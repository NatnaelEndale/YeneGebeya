"""Shared JWT authentication, password hashing, and user dependencies (S2/N2 seam)."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
from dataclasses import dataclass
from pathlib import Path

import bcrypt
from fastapi import Depends, HTTPException, Request
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db


class AuthSettings(BaseSettings):
    jwt_secret_key: str = "dev-local-secret-change-me"
    jwt_expire_hours: int = 24
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    local_storage_dir: str = "./uploads"

    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[3] / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


auth_settings = AuthSettings()


@dataclass(frozen=True)
class AuthenticatedUser:
    id: int
    role: str
    status: str
    token_version: int = 0


@dataclass(frozen=True)
class AccessTokenClaims:
    user_id: int
    token_version: int


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def create_access_token(user_id: int, token_version: int = 0) -> tuple[str, int]:
    expires_in = max(60, min(86400, auth_settings.jwt_expire_hours * 3600))
    now = int(time.time())
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    payload = _b64url_encode(
        json.dumps(
            {
                "sub": str(user_id),
                "iat": now,
                "exp": now + expires_in,
                "ver": token_version,
            }
        ).encode()
    )
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = hmac.new(
        auth_settings.jwt_secret_key.encode("utf-8"),
        signing_input,
        hashlib.sha256,
    ).digest()
    return f"{header}.{payload}.{_b64url_encode(sig)}", expires_in


def decode_access_token_claims(token: str) -> AccessTokenClaims | None:
    parts = token.split(".")
    if len(parts) != 3:
        return None
    header_b64, payload_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = hmac.new(
        auth_settings.jwt_secret_key.encode("utf-8"),
        signing_input,
        hashlib.sha256,
    ).digest()
    try:
        actual_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(actual_sig, expected_sig):
            return None
        payload = json.loads(_b64url_decode(payload_b64))
        if int(payload.get("exp", 0)) <= int(time.time()):
            return None
        token_version = int(payload.get("ver", 0))
        if token_version < 0:
            return None
        return AccessTokenClaims(
            user_id=int(payload["sub"]),
            token_version=token_version,
        )
    except (ValueError, KeyError, TypeError, OverflowError, json.JSONDecodeError):
        return None


def decode_access_token(token: str) -> int | None:
    claims = decode_access_token_claims(token)
    return claims.user_id if claims else None


def _extract_bearer(request: Request) -> str | None:
    auth = request.headers.get("Authorization")
    if not auth:
        return None
    scheme, _, token = auth.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        return None
    return token.strip()


def _load_user(db: Session, user_id: int) -> AuthenticatedUser | None:
    row = db.execute(
        text("SELECT id, role, status, token_version FROM users WHERE id = :uid"),
        {"uid": user_id},
    ).one_or_none()
    if row is None:
        return None
    return AuthenticatedUser(
        id=int(row.id),
        role=row.role,
        status=row.status,
        token_version=int(row.token_version),
    )


def optional_user(
    request: Request,
    db: Session = Depends(get_db),
) -> AuthenticatedUser | None:
    token = _extract_bearer(request)
    if not token:
        return None
    claims = decode_access_token_claims(token)
    if claims is None:
        return None
    user = _load_user(db, claims.user_id)
    if (
        user is None
        or user.status != "active"
        or user.token_version != claims.token_version
    ):
        return None
    return user


def require_user(
    request: Request,
    db: Session = Depends(get_db),
) -> AuthenticatedUser:
    token = _extract_bearer(request)
    if not token:
        raise HTTPException(
            status_code=401,
            detail={"code": "UNAUTHORIZED", "message": "Please sign in to continue."},
        )
    claims = decode_access_token_claims(token)
    if claims is None:
        raise HTTPException(
            status_code=401,
            detail={"code": "UNAUTHORIZED", "message": "Invalid or expired session."},
        )
    user = _load_user(db, claims.user_id)
    if user is None:
        raise HTTPException(
            status_code=401,
            detail={"code": "UNAUTHORIZED", "message": "Please sign in to continue."},
        )
    if user.token_version != claims.token_version:
        raise HTTPException(
            status_code=401,
            detail={"code": "UNAUTHORIZED", "message": "Invalid or expired session."},
        )
    if user.status == "suspended":
        raise HTTPException(
            status_code=403,
            detail={
                "code": "ACCOUNT_SUSPENDED",
                "message": "This account is suspended.",
            },
        )
    return user
