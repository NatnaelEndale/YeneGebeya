from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.core import bootstrap_routes
from app.core.security import AuthenticatedUser
from app.modules.users.errors import AccountLockedError, InvalidCredentialsError


class FakeSession:
    def __init__(self) -> None:
        self.statements = []
        self.commit_calls = 0
        self.rollback_calls = 0

    def execute(self, statement, params=None):
        self.statements.append((str(statement), params))

    def commit(self) -> None:
        self.commit_calls += 1

    def rollback(self) -> None:
        self.rollback_calls += 1


def test_login_calls_lockout_service_and_issues_current_token_version(monkeypatch):
    session = FakeSession()
    user = SimpleNamespace(id=5, token_version=3)
    auth_user = bootstrap_routes.MeUserOut(
        id=5,
        display_name="Test User",
        photo_url=None,
        bio=None,
        area=None,
        joined_at="2026-12-29T00:00:00Z",
        activity={"sold": 0, "given_away": 0, "exchanged": 0},
        full_name="Test User",
        email="test@example.com",
        role="user",
        area_id=None,
    )
    authenticate_calls = []
    token_calls = []
    monkeypatch.setattr(
        bootstrap_routes,
        "authenticate_user",
        lambda db, email, password: (
            authenticate_calls.append((db, email, password)) or user
        ),
    )
    monkeypatch.setattr(
        bootstrap_routes,
        "create_access_token",
        lambda user_id, token_version: (
            token_calls.append((user_id, token_version)) or ("token", 86400)
        ),
    )
    monkeypatch.setattr(bootstrap_routes, "_build_me", lambda db, user_id: auth_user)

    result = bootstrap_routes.login(
        session,
        bootstrap_routes.LoginIn(email="test@example.com", password="Password1"),
    )

    assert authenticate_calls == [(session, "test@example.com", "Password1")]
    assert token_calls == [(5, 3)]
    assert session.commit_calls == 1
    assert result.token == "token"


@pytest.mark.parametrize(
    ("error", "status_code", "commit_calls", "rollback_calls"),
    [
        (InvalidCredentialsError(), 401, 1, 0),
        (AccountLockedError(), 429, 0, 1),
    ],
)
def test_login_persists_failed_attempt_or_rolls_back_rejected_attempt(
    monkeypatch, error, status_code, commit_calls, rollback_calls
):
    session = FakeSession()

    def fail_authentication(*args):
        raise error

    monkeypatch.setattr(bootstrap_routes, "authenticate_user", fail_authentication)

    with pytest.raises(HTTPException) as exc_info:
        bootstrap_routes.login(
            session,
            bootstrap_routes.LoginIn(email="test@example.com", password="WrongPass1"),
        )

    assert exc_info.value.status_code == status_code
    assert session.commit_calls == commit_calls
    assert session.rollback_calls == rollback_calls


def test_logout_increments_version_and_commits():
    session = FakeSession()
    user = AuthenticatedUser(id=7, role="user", status="active", token_version=0)

    response = bootstrap_routes.logout(session, user)

    query, params = session.statements[0]
    assert "token_version = token_version + 1" in query
    assert params == {"uid": 7}
    assert session.commit_calls == 1
    assert response.status_code == 204


def test_authentication_rejects_token_after_its_version_is_invalidated():
    from fastapi import Request

    from app.core.security import create_access_token, require_user

    class VersionedSession:
        def execute(self, statement, params=None):
            return SimpleNamespace(
                one_or_none=lambda: SimpleNamespace(
                    id=params["uid"],
                    role="user",
                    status="active",
                    token_version=1,
                )
            )

    token, _ = create_access_token(7, token_version=0)
    request = Request(
        {
            "type": "http",
            "headers": [(b"authorization", f"Bearer {token}".encode())],
            "method": "GET",
            "path": "/protected",
            "query_string": b"",
            "server": ("test", 80),
            "scheme": "http",
            "client": ("test", 1234),
            "http_version": "1.1",
        }
    )

    with pytest.raises(HTTPException) as exc_info:
        require_user(request, VersionedSession())

    assert exc_info.value.status_code == 401
