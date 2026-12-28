from __future__ import annotations

from uuid import uuid4

import pytest
from starlette.websockets import WebSocketDisconnect
from tests.conftest import auth_headers, jpeg_bytes, login_token, register_user


def test_auth_register_login_and_me(client):
    username = f"tester-{uuid4().hex[:8]}"
    email = f"{username}@example.com"
    register = client.post(
        "/api/v1/auth/register",
        json={"username": username, "email": email, "password": "secret123"},
    )
    assert register.status_code == 200
    assert register.json()["username"] == username

    login = client.post("/api/v1/auth/login", json={"username": username, "password": "secret123"})
    assert login.status_code == 200
    token = login.json()["access_token"]
    assert token

    me = client.get("/api/v1/auth/me", headers=auth_headers(token))
    assert me.status_code == 200
    assert me.json()["username"] == username


def test_form_login_redirects_with_a_token_and_keeps_the_login_locale(client):
    username = f"form-user-{uuid4().hex[:8]}"
    register_user(client, username)

    login = client.post(
        "/api/v1/auth/login",
        data={"username": username, "password": "secret123"},
        headers={"Referer": "https://www.derfband.com/ru/login"},
        follow_redirects=False,
    )
    assert login.status_code == 303
    location = login.headers["location"]
    assert location.startswith("/ru/login#access_token=")
    token = location.split("#access_token=", 1)[1]
    me = client.get("/api/v1/auth/me", headers=auth_headers(token))
    assert me.status_code == 200
    assert me.json()["username"] == username


def test_form_login_rejects_bad_credentials_without_a_token(client):
    username = f"form-bad-{uuid4().hex[:8]}"
    register_user(client, username)

    login = client.post(
        "/api/v1/auth/login",
        data={"username": username, "password": "wrong"},
        headers={"Referer": "https://derfband.com/login"},
        follow_redirects=False,
    )
    assert login.status_code == 303
    assert login.headers["location"] == "/login?signin=failed"
    assert "access_token" not in login.headers["location"]


def test_form_login_rejects_an_empty_password(client):
    username = f"form-empty-{uuid4().hex[:8]}"
    register_user(client, username)

    login = client.post(
        "/api/v1/auth/login",
        data={"username": username, "password": ""},
        headers={"Referer": "https://derfband.com/login"},
        follow_redirects=False,
    )
    assert login.status_code == 303
    assert login.headers["location"] == "/login?signin=failed"
    assert "access_token" not in login.headers["location"]


def test_form_login_ignores_a_foreign_referer_path(client):
    username = f"form-ref-{uuid4().hex[:8]}"
    register_user(client, username)

    login = client.post(
        "/api/v1/auth/login",
        data={"username": username, "password": "secret123"},
        headers={"Referer": "https://evil.example/admin"},
        follow_redirects=False,
    )
    assert login.status_code == 303
    assert login.headers["location"].startswith("/login#access_token=")


def test_auth_rejects_bad_credentials(client):
    username = f"bad-user-{uuid4().hex[:8]}"
    client.post(
        "/api/v1/auth/register",
        json={"username": username, "email": f"{username}@example.com", "password": "secret123"},
    )
    bad_login = client.post("/api/v1/auth/login", json={"username": username, "password": "wrong"})
    assert bad_login.status_code == 401


def test_login_rejects_a_disabled_user(client):
    username = f"disabled-{uuid4().hex[:8]}"
    register_user(client, username)

    async def disable() -> None:
        from sqlmodel import select

        from app.db.session import AsyncSessionLocal
        from app.models import User

        async with AsyncSessionLocal() as session:
            user = (await session.exec(select(User).where(User.username == username))).first()
            user.is_active = False
            session.add(user)
            await session.commit()

    client.portal.call(disable)
    login = client.post("/api/v1/auth/login", json={"username": username, "password": "secret123"})
    assert login.status_code == 401
    assert "access_token" not in login.json()


def test_login_and_register_reject_an_empty_password(client):
    username = f"empty-{uuid4().hex[:8]}"
    register = client.post(
        "/api/v1/auth/register",
        json={"username": username, "email": f"{username}@example.com", "password": ""},
    )
    assert register.status_code == 422

    register_user(client, username)
    login = client.post("/api/v1/auth/login", json={"username": username, "password": ""})
    assert login.status_code == 422


def test_register_rejects_a_duplicate_email(client):
    email = f"shared-{uuid4().hex[:8]}@example.com"
    first = client.post(
        "/api/v1/auth/register",
        json={"username": f"first-{uuid4().hex[:8]}", "email": email, "password": "secret123"},
    )
    second = client.post(
        "/api/v1/auth/register",
        json={"username": f"second-{uuid4().hex[:8]}", "email": email, "password": "secret123"},
    )
    assert first.status_code == 200
    assert second.status_code == 400


def test_forum_thread_and_post_flow(client):
    username = f"forum-user-{uuid4().hex[:8]}"
    register_user(client, username)
    token = login_token(client, username)

    thread = client.post(
        "/api/v1/forum/threads", json={"title": "General"}, headers=auth_headers(token)
    )
    assert thread.status_code == 200
    thread_id = thread.json()["id"]

    post = client.post(
        f"/api/v1/forum/threads/{thread_id}/posts",
        json={"content": "Hello forum"},
        headers=auth_headers(token),
    )
    assert post.status_code == 200
    assert post.json()["content"] == "Hello forum"

    listed = client.get(f"/api/v1/forum/threads/{thread_id}/posts")
    assert listed.status_code == 200
    assert len(listed.json()) == 1
    assert listed.json()[0]["content"] == "Hello forum"

    threads = client.get("/api/v1/forum/threads")
    assert threads.status_code == 200
    assert any(item["id"] == thread_id and item["title"] == "General" for item in threads.json())

    fetched = client.get(f"/api/v1/forum/threads/{thread_id}")
    assert fetched.status_code == 200
    assert fetched.json()["title"] == "General"

    summary = next(item for item in threads.json() if item["id"] == thread_id)
    assert summary["reply_count"] == 0
    assert summary["starter_author_name"] == username
    assert summary["excerpt"] == "Hello forum"


def test_forum_thread_list_includes_reply_metadata(client):
    username = f"forum-meta-{uuid4().hex[:8]}"
    register_user(client, username)
    token = login_token(client, username)

    thread = client.post(
        "/api/v1/forum/threads", json={"title": "Meta"}, headers=auth_headers(token)
    )
    thread_id = thread.json()["id"]
    headers = auth_headers(token)
    client.post(
        f"/api/v1/forum/threads/{thread_id}/posts",
        json={"content": "Opening paragraph for the list."},
        headers=headers,
    )
    client.post(
        f"/api/v1/forum/threads/{thread_id}/posts", json={"content": "Follow-up"}, headers=headers
    )

    listed = client.get("/api/v1/forum/threads")
    summary = next(item for item in listed.json() if item["id"] == thread_id)
    assert summary["reply_count"] == 1
    assert summary["excerpt"] == "Opening paragraph for the list."
    assert summary["starter_author_name"] == username
    assert summary["last_activity_at"] is not None

    detail = client.get(f"/api/v1/forum/threads/{thread_id}")
    assert detail.status_code == 200
    payload = detail.json()
    assert payload["reply_count"] == summary["reply_count"]
    assert payload["starter_author_name"] == summary["starter_author_name"]
    assert payload["starter_author_id"] == summary["starter_author_id"]
    assert payload["excerpt"] == summary["excerpt"]
    assert payload["last_activity_at"] == summary["last_activity_at"]


def test_forum_thread_detail_matches_list_for_an_empty_thread(client):
    username = f"forum-empty-{uuid4().hex[:8]}"
    register_user(client, username)
    token = login_token(client, username)

    thread = client.post(
        "/api/v1/forum/threads", json={"title": "Empty detail"}, headers=auth_headers(token)
    )
    thread_id = thread.json()["id"]

    listed = client.get("/api/v1/forum/threads")
    summary = next(item for item in listed.json() if item["id"] == thread_id)
    detail = client.get(f"/api/v1/forum/threads/{thread_id}")
    assert detail.status_code == 200
    payload = detail.json()
    assert payload["reply_count"] == summary["reply_count"] == 0
    assert payload["starter_author_name"] == summary["starter_author_name"] == username
    assert payload["starter_author_id"] == summary["starter_author_id"]


def test_forum_empty_thread_lists_no_posts(client):
    username = f"forum-user-{uuid4().hex[:8]}"
    client.post(
        "/api/v1/auth/register",
        json={"username": username, "email": f"{username}@example.com", "password": "secret123"},
    )
    login = client.post("/api/v1/auth/login", json={"username": username, "password": "secret123"})
    token = login.json()["access_token"]
    thread = client.post(
        "/api/v1/forum/threads", json={"title": "Empty"}, headers=auth_headers(token)
    )
    thread_id = thread.json()["id"]

    listed = client.get(f"/api/v1/forum/threads/{thread_id}/posts")
    assert listed.status_code == 200
    assert listed.json() == []


def test_forum_returns_404_for_missing_thread(client):
    username = f"forum-user-{uuid4().hex[:8]}"
    register_user(client, username)
    token = login_token(client, username)
    missing_post = client.post(
        "/api/v1/forum/threads/999999/posts",
        json={"content": "No thread"},
        headers=auth_headers(token),
    )
    assert missing_post.status_code == 404

    missing_thread = client.get("/api/v1/forum/threads/999999")
    assert missing_thread.status_code == 404

    missing_posts = client.get("/api/v1/forum/threads/999999/posts")
    assert missing_posts.status_code == 404


def test_chat_identifies_the_sender_and_sends_history_on_connect(client):
    username = f"chat-user-{uuid4().hex[:8]}"
    register_user(client, username)
    token = login_token(client, username)
    me = client.get("/api/v1/auth/me", headers=auth_headers(token))
    sender_id = me.json()["id"]

    with pytest.raises(WebSocketDisconnect), client.websocket_connect("/api/v1/ws/live"):
        pass
    with (
        pytest.raises(WebSocketDisconnect),
        client.websocket_connect("/api/v1/ws/live?token=not-a-token"),
    ):
        pass

    with client.websocket_connect(f"/api/v1/ws/live?token={token}") as ws:
        ws.send_text("hello live room")
        echoed = ws.receive_json()
        assert echoed["content"] == "hello live room"
        assert echoed["sender_id"] == sender_id
        assert echoed["room"] == "live"

    with client.websocket_connect(f"/api/v1/ws/live?token={token}") as ws:
        history = ws.receive_json()
        assert history["content"] == "hello live room"
        assert history["sender_id"] == sender_id

    messages = client.get("/api/v1/chat/messages/live")
    assert messages.status_code == 200
    payload = messages.json()
    assert len(payload) >= 1
    assert payload[0]["content"] == "hello live room"
    assert payload[0]["sender_id"] == sender_id

    anonymous = client.post("/api/v1/chat/messages/live", json={"content": "no token"})
    assert anonymous.status_code == 401
    posted = client.post(
        "/api/v1/chat/messages/live",
        json={"content": "posted over http"},
        headers=auth_headers(token),
    )
    assert posted.status_code == 200
    assert posted.json()["content"] == "posted over http"
    assert posted.json()["sender_id"] == sender_id


def test_media_upload_and_list(client, admin_headers):
    upload = client.post(
        "/api/v1/media/upload",
        files={"file": ("photo.jpg", jpeg_bytes(), "image/jpeg")},
        data={"media_type": "photo", "title": "Uploaded", "lang": "en", "is_featured": "true"},
        headers=admin_headers,
    )
    assert upload.status_code == 200
    item = upload.json()
    assert item["title"] == "Uploaded"
    assert item["url"].startswith("/media/")
    assert item["thumbnail_url"].startswith("/media/")
    thumbnail = client.get(item["thumbnail_url"])
    assert thumbnail.status_code == 200
    assert thumbnail.content.startswith(b"\xff\xd8")

    listed = client.get("/api/v1/media/list", params={"lang": "en"})
    assert listed.status_code == 200
    assert any(entry["title"] == "Uploaded" for entry in listed.json())

    patched = client.patch(
        f"/api/v1/media/{item['id']}",
        json={"title": "D.E.R.F.", "caption": "August", "is_featured": False},
        headers=admin_headers,
    )
    assert patched.status_code == 200
    assert patched.json()["title"] == "D.E.R.F."
    assert patched.json()["caption"] == "August"


def test_media_upload_rejects_a_disallowed_or_oversized_file(client, admin_headers, monkeypatch):
    from app.services import media_storage

    rejected = client.post(
        "/api/v1/media/upload",
        files={"file": ("payload.php", b"<?php echo 1;", "application/x-php")},
        data={"media_type": "photo", "title": "Bad", "lang": "en"},
        headers=admin_headers,
    )
    assert rejected.status_code == 400

    mismatched = client.post(
        "/api/v1/media/upload",
        files={"file": ("photo.jpg", b"<?php echo 1;", "image/jpeg")},
        data={"media_type": "photo", "title": "Mismatch", "lang": "en"},
        headers=admin_headers,
    )
    assert mismatched.status_code == 400

    empty = client.post(
        "/api/v1/media/upload",
        files={"file": ("photo.jpg", b"", "image/jpeg")},
        data={"media_type": "photo", "title": "Empty", "lang": "en"},
        headers=admin_headers,
    )
    assert empty.status_code == 400

    allowed = client.post(
        "/api/v1/media/upload",
        files={"file": ("photo.jpg", jpeg_bytes(), "image/jpeg")},
        data={"media_type": "photo", "title": "Allowed", "lang": "en"},
        headers=admin_headers,
    )
    assert allowed.status_code == 200

    monkeypatch.setattr(media_storage, "MAX_UPLOAD_BYTES", 32)
    oversized = client.post(
        "/api/v1/media/upload",
        files={"file": ("photo.jpg", jpeg_bytes() + b"\x00" * 64, "image/jpeg")},
        data={"media_type": "photo", "title": "Huge", "lang": "en"},
        headers=admin_headers,
    )
    assert oversized.status_code == 400


def test_default_secret_key_stops_startup():
    import os
    import subprocess
    import sys

    env = os.environ.copy()
    env["SECRET_KEY"] = "please-change-this-secret-key"
    env["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"
    result = subprocess.run(
        [
            sys.executable,
            "-c",
            "from fastapi.testclient import TestClient; from app.main import app; "
            "TestClient(app).__enter__()",
        ],
        cwd=os.path.dirname(os.path.dirname(__file__)),
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode != 0
    assert "SECRET_KEY must be set to a non-default value" in (result.stderr + result.stdout)
