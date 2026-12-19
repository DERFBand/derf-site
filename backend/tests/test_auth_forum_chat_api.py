from __future__ import annotations

import os
import subprocess
import sys
from uuid import uuid4

import pytest
from starlette.websockets import WebSocketDisconnect

from tests.conftest import auth_headers, deactivate_user, jpeg_bytes, register_user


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


def test_auth_rejects_bad_credentials(client):
    username = f"bad-user-{uuid4().hex[:8]}"
    client.post(
        "/api/v1/auth/register",
        json={"username": username, "email": f"{username}@example.com", "password": "secret123"},
    )
    bad_login = client.post("/api/v1/auth/login", json={"username": username, "password": "wrong"})
    assert bad_login.status_code == 401


@pytest.mark.parametrize("path", ["/api/v1/auth/register", "/api/v1/auth/login"])
def test_auth_rejects_an_empty_password(client, path):
    username = f"empty-{uuid4().hex[:8]}"
    payload = {"username": username, "password": ""}
    if path.endswith("/register"):
        payload["email"] = f"{username}@example.com"
    else:
        client.post(
            "/api/v1/auth/register",
            json={"username": username, "email": f"{username}@example.com", "password": "secret123"},
        )
    response = client.post(path, json=payload)
    assert response.status_code == 422


def test_login_rejects_a_disabled_user(client):
    account = register_user(client, prefix="disabled")
    deactivate_user(client, account["username"])
    login = client.post(
        "/api/v1/auth/login",
        json={"username": account["username"], "password": account["password"]},
    )
    assert login.status_code == 401
    neighbour = register_user(client, prefix="active")
    allowed = client.post(
        "/api/v1/auth/login",
        json={"username": neighbour["username"], "password": neighbour["password"]},
    )
    assert allowed.status_code == 200


def test_register_rejects_a_duplicate_email(client):
    first = f"mail-{uuid4().hex[:8]}"
    email = f"{first}@example.com"
    created = client.post(
        "/api/v1/auth/register",
        json={"username": first, "email": email, "password": "secret123"},
    )
    assert created.status_code == 200
    duplicate = client.post(
        "/api/v1/auth/register",
        json={"username": f"other-{uuid4().hex[:8]}", "email": email, "password": "secret123"},
    )
    assert duplicate.status_code == 400
    neighbour = client.post(
        "/api/v1/auth/register",
        json={
            "username": f"fresh-{uuid4().hex[:8]}",
            "email": f"fresh-{uuid4().hex[:8]}@example.com",
            "password": "secret123",
        },
    )
    assert neighbour.status_code == 200


@pytest.mark.parametrize("secret_key", ["please-change-this-secret-key", ""])
def test_default_or_empty_secret_key_prevents_startup(secret_key):
    env = os.environ.copy()
    env["SECRET_KEY"] = secret_key
    env["DATABASE_URL"] = os.environ["DATABASE_URL"]
    refused = subprocess.run(
        [sys.executable, "-c", "from app.core.config import settings"],
        cwd=os.path.dirname(os.path.dirname(__file__)),
        env=env,
        capture_output=True,
        text=True,
    )
    assert refused.returncode != 0


def test_non_default_secret_key_allows_startup():
    env = os.environ.copy()
    env["SECRET_KEY"] = "test-secret-key-not-for-production"
    env["DATABASE_URL"] = os.environ["DATABASE_URL"]
    allowed = subprocess.run(
        [sys.executable, "-c", "from app.core.config import settings"],
        cwd=os.path.dirname(os.path.dirname(__file__)),
        env=env,
        capture_output=True,
        text=True,
    )
    assert allowed.returncode == 0


def test_forum_thread_and_post_flow(client):
    account = register_user(client, prefix="forum-user")
    token = account["token"]

    thread = client.post("/api/v1/forum/threads", json={"title": "General"}, headers=auth_headers(token))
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


def test_forum_returns_404_for_missing_thread(client):
    account = register_user(client, prefix="forum-user")
    missing = client.post(
        "/api/v1/forum/threads/999999/posts",
        json={"content": "No thread"},
        headers=auth_headers(account["token"]),
    )
    assert missing.status_code == 404


def test_chat_rejects_an_unauthenticated_socket(client):
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/api/v1/ws/live"):
            pass
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/api/v1/ws/live?token=not-a-token"):
            pass
    account = register_user(client, prefix="muted")
    deactivate_user(client, account["username"])
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(f"/api/v1/ws/live?token={account['token']}"):
            pass


def test_chat_messages_endpoint_returns_persisted_messages(client, user_account):
    room = f"live-{uuid4().hex[:8]}"
    with client.websocket_connect(f"/api/v1/ws/{room}?token={user_account['token']}") as ws:
        history = ws.receive_json()
        assert history == []
        ws.send_text("hello live room")
        echoed = ws.receive_json()
        assert echoed["content"] == "hello live room"
        assert echoed["sender_id"] == int(user_account["id"])

    messages = client.get(f"/api/v1/chat/messages/{room}")
    assert messages.status_code == 200
    payload = messages.json()
    assert len(payload) >= 1
    assert payload[0]["content"] == "hello live room"
    assert payload[0]["sender_id"] == int(user_account["id"])

    with client.websocket_connect(f"/api/v1/ws/{room}?token={user_account['token']}") as ws:
        history = ws.receive_json()
        assert history[0]["content"] == "hello live room"
        assert history[0]["sender_id"] == int(user_account["id"])


def test_media_upload_and_list(client, admin_account, user_account):
    anonymous = client.post(
        "/api/v1/media/upload",
        files={"file": ("photo.jpg", jpeg_bytes(), "image/jpeg")},
        data={"media_type": "photo", "title": "Uploaded", "lang": "en", "is_featured": "true"},
    )
    assert anonymous.status_code == 401

    member = client.post(
        "/api/v1/media/upload",
        files={"file": ("photo.jpg", jpeg_bytes(), "image/jpeg")},
        data={"media_type": "photo", "title": "Uploaded", "lang": "en", "is_featured": "true"},
        headers=auth_headers(user_account["token"]),
    )
    assert member.status_code == 403

    rejected = client.post(
        "/api/v1/media/upload",
        files={"file": ("payload.php", b"<?php echo 1;", "application/x-php")},
        data={"media_type": "photo", "title": "Bad", "lang": "en"},
        headers=auth_headers(admin_account["token"]),
    )
    assert rejected.status_code == 400

    mismatched = client.post(
        "/api/v1/media/upload",
        files={"file": ("photo.jpg", b"<?php echo 1;", "image/jpeg")},
        data={"media_type": "photo", "title": "Mismatch", "lang": "en"},
        headers=auth_headers(admin_account["token"]),
    )
    assert mismatched.status_code == 400

    empty = client.post(
        "/api/v1/media/upload",
        files={"file": ("photo.jpg", b"", "image/jpeg")},
        data={"media_type": "photo", "title": "Empty", "lang": "en"},
        headers=auth_headers(admin_account["token"]),
    )
    assert empty.status_code == 400

    upload = client.post(
        "/api/v1/media/upload",
        files={"file": ("photo.jpg", jpeg_bytes(), "image/jpeg")},
        data={"media_type": "photo", "title": "Uploaded", "lang": "en", "is_featured": "true"},
        headers=auth_headers(admin_account["token"]),
    )
    assert upload.status_code == 200
    item = upload.json()
    assert item["title"] == "Uploaded"
    assert item["url"].startswith("/media/")

    listed = client.get("/api/v1/media/list", params={"lang": "en"})
    assert listed.status_code == 200
    assert any(entry["title"] == "Uploaded" for entry in listed.json())


def test_media_upload_rejects_an_oversized_file(client, admin_account, monkeypatch):
    from app.services import media_storage

    monkeypatch.setattr(media_storage, "MAX_UPLOAD_BYTES", 32)
    oversized = client.post(
        "/api/v1/media/upload",
        files={"file": ("photo.jpg", jpeg_bytes() + b"\x00" * 64, "image/jpeg")},
        data={"media_type": "photo", "title": "Huge", "lang": "en"},
        headers=auth_headers(admin_account["token"]),
    )
    assert oversized.status_code == 400
