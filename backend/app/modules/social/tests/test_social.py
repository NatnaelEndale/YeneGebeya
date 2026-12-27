"""Database integration tests for community comments and feed posts (K1, K2)."""

from sqlalchemy import text


def test_listing_comments_add_list_notify_and_permissions(
    client, db, as_user, make_user, make_listing
):
    owner = make_user("Owner")
    commenter = make_user("Commenter")
    bystander = make_user("Bystander")
    listing_id = make_listing(owner)

    # Signed-out users can read, not post.
    assert client.get(f"/api/v1/listings/{listing_id}/comments").status_code == 200
    assert (
        client.post(
            f"/api/v1/listings/{listing_id}/comments", json={"body": "Hello"}
        ).status_code
        == 401
    )

    added = client.post(
        f"/api/v1/listings/{listing_id}/comments",
        headers=as_user(commenter),
        json={"body": "Is the price negotiable?"},
    )
    assert added.status_code == 201
    comment_id = added.json()["id"]
    assert added.json()["author"]["display_name"] == "Commenter"

    # Owner was notified.
    notif_count = db.scalar(
        text(
            "SELECT COUNT(*) FROM notifications "
            "WHERE recipient_id = :uid AND type = 'comment'"
        ),
        {"uid": owner},
    )
    assert notif_count == 1

    listed = client.get(f"/api/v1/listings/{listing_id}/comments")
    assert listed.json()["total"] == 1

    # Bystander cannot delete; listing owner CAN delete.
    assert (
        client.delete(
            f"/api/v1/comments/{comment_id}", headers=as_user(bystander)
        ).status_code
        == 403
    )
    assert (
        client.delete(
            f"/api/v1/comments/{comment_id}", headers=as_user(owner)
        ).status_code
        == 204
    )
    assert client.get(f"/api/v1/listings/{listing_id}/comments").json()["total"] == 0


def test_posts_feed_create_comment_and_delete(
    client, db, as_user, make_user, tmp_path, monkeypatch
):
    monkeypatch.setenv("LOCAL_STORAGE_DIR", str(tmp_path))
    author = make_user("Author")
    reader = make_user("Reader")

    created = client.post(
        "/api/v1/posts",
        headers=as_user(author),
        data={"body": "Anyone selling discrete math notes?"},
        files={"image": ("note.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
    )
    assert created.status_code == 201
    post = created.json()
    assert post["comment_count"] == 0
    assert post["image_url"] is not None

    # Reject unsupported file type.
    bad = client.post(
        "/api/v1/posts",
        headers=as_user(author),
        data={"body": "Bad upload"},
        files={"image": ("doc.pdf", b"%PDF-1.4", "application/pdf")},
    )
    assert bad.status_code == 422

    # Comment on post updates count and notifies author.
    comment = client.post(
        f"/api/v1/posts/{post['id']}/comments",
        headers=as_user(reader),
        json={"body": "I have a copy at 5 Kilo!"},
    )
    assert comment.status_code == 201
    comment_id = comment.json()["id"]

    feed = client.get("/api/v1/posts")
    assert feed.status_code == 200
    assert feed.json()["total"] == 1
    assert feed.json()["items"][0]["comment_count"] == 1

    # Author cannot delete reader's post comment (only listing owners can).
    assert (
        client.delete(
            f"/api/v1/comments/{comment_id}", headers=as_user(author)
        ).status_code
        == 403
    )
    # Reader deletes own post comment.
    assert (
        client.delete(
            f"/api/v1/comments/{comment_id}", headers=as_user(reader)
        ).status_code
        == 204
    )

    # Only author can delete the post.
    assert (
        client.delete(
            f"/api/v1/posts/{post['id']}", headers=as_user(reader)
        ).status_code
        == 403
    )
    assert (
        client.delete(
            f"/api/v1/posts/{post['id']}", headers=as_user(author)
        ).status_code
        == 204
    )
    assert client.get("/api/v1/posts").json()["total"] == 0
