"""Tests for listing soft-delete (L1) and image upload/delete (L2)."""

from collections.abc import Iterator
from io import BytesIO
from types import SimpleNamespace

import pytest
from fastapi import Header
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.main import app
from app.modules.listings.errors import NotAuthenticated
from app.modules.listings.integration import current_user
from app.modules.listings.tests.conftest import insert_listing


@pytest.fixture
def client(db: Session) -> Iterator[TestClient]:
    def override_db() -> Iterator[Session]:
        db.commit()
        yield db

    def override_user(
        x_test_user_id: str | None = Header(default=None),
    ) -> SimpleNamespace:
        if not x_test_user_id:
            raise NotAuthenticated()
        return SimpleNamespace(id=int(x_test_user_id))

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[current_user] = override_user
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def _png_bytes(width: int = 1600, height: int = 900) -> bytes:
    buf = BytesIO()
    Image.new("RGB", (width, height), color=(180, 65, 31)).save(buf, format="PNG")
    return buf.getvalue()


def test_upload_resize_limit_and_delete_images(
    client: TestClient, db: Session, tmp_path, monkeypatch
):
    monkeypatch.setenv("LOCAL_STORAGE_DIR", str(tmp_path))
    ids = insert_listing(db, type="sale")
    owner = ids["owner_id"]
    lid = ids["listing_id"]
    other = insert_listing(db, type="sale")["owner_id"]

    # Non-owner forbidden
    resp = client.post(
        f"/api/v1/listings/{lid}/images",
        headers={"X-Test-User-Id": str(other)},
        files={"file": ("a.png", _png_bytes(200, 100), "image/png")},
    )
    assert resp.status_code == 403

    # Fake .jpg (non-image payload) rejected
    bad = client.post(
        f"/api/v1/listings/{lid}/images",
        headers={"X-Test-User-Id": str(owner)},
        files={"file": ("evil.jpg", b"not-an-image", "image/jpeg")},
    )
    assert bad.status_code == 422

    # Upload 5 valid images (oversized 1600x900 resized cleanly)
    image_ids = []
    for idx in range(5):
        up = client.post(
            f"/api/v1/listings/{lid}/images",
            headers={"X-Test-User-Id": str(owner)},
            files={"file": (f"img{idx}.png", _png_bytes(), "image/png")},
        )
        assert up.status_code == 201
        body = up.json()
        assert body["position"] == idx + 1
        image_ids.append(body["id"])

    # 6th image rejected
    sixth = client.post(
        f"/api/v1/listings/{lid}/images",
        headers={"X-Test-User-Id": str(owner)},
        files={"file": ("extra.png", _png_bytes(200, 200), "image/png")},
    )
    assert sixth.status_code == 422

    # Delete first image
    deleted = client.delete(
        f"/api/v1/listings/{lid}/images/{image_ids[0]}",
        headers={"X-Test-User-Id": str(owner)},
    )
    assert deleted.status_code == 204


def test_delete_listing_closes_interests_and_blocks_reserved(
    client: TestClient, db: Session
):
    giveaway = insert_listing(db, type="giveaway")
    owner = giveaway["owner_id"]
    giveaway_id = giveaway["listing_id"]
    interested = insert_listing(db, type="sale")["owner_id"]

    reserved_id = db.execute(
        text(
            "INSERT INTO listings (owner_id, title, description, category_id, "
            "condition, type, price, area_id, status) "
            "VALUES (:owner, 'Reserved item', 'A description long enough', :cat, "
            "'good', 'sale', 200, :area, 'reserved') RETURNING id"
        ),
        {
            "owner": owner,
            "cat": giveaway["category_id"],
            "area": giveaway["area_id"],
        },
    ).scalar_one()

    db.execute(
        text(
            "INSERT INTO giveaway_interests (listing_id, user_id, note) "
            "VALUES (:lid, :uid, 'Please')"
        ),
        {"lid": giveaway_id, "uid": interested},
    )

    assert (
        client.delete(
            f"/api/v1/listings/{reserved_id}",
            headers={"X-Test-User-Id": str(owner)},
        ).status_code
        == 409
    )

    res = client.delete(
        f"/api/v1/listings/{giveaway_id}",
        headers={"X-Test-User-Id": str(owner)},
    )
    assert res.status_code == 204

    removed = db.scalar(
        text("SELECT removed FROM listings WHERE id = :lid"), {"lid": giveaway_id}
    )
    assert removed is True
    notif_count = db.scalar(
        text(
            "SELECT COUNT(*) FROM notifications "
            "WHERE recipient_id = :uid AND type = 'content_removed'"
        ),
        {"uid": interested},
    )
    assert notif_count == 1
