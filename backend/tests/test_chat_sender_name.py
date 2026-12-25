from __future__ import annotations

from uuid import uuid4

from tests.conftest import auth_headers, login_token, register_user


def test_chat_messages_include_sender_name(client):
    username = f"chat-name-{uuid4().hex[:8]}"
    register_user(client, username)
    token = login_token(client, username)
    marker = f"named-{uuid4().hex[:8]}"
    live_marker = f"{marker}-ws"

    posted = client.post(
        "/api/v1/chat/messages/live",
        json={"content": marker},
        headers=auth_headers(token),
    )
    assert posted.status_code == 200
    assert posted.json()["sender_name"] == username

    history = client.get("/api/v1/chat/messages/live")
    assert history.status_code == 200
    row = next(item for item in history.json() if item["content"] == marker)
    assert row["sender_name"] == username

    with client.websocket_connect(f"/api/v1/ws/live?token={token}") as ws:
        backlog = ws.receive_json()
        while backlog.get("content") != marker:
            backlog = ws.receive_json()
        assert backlog["sender_name"] == username

        ws.send_text(live_marker)
        echoed = ws.receive_json()
        while echoed.get("content") != live_marker:
            echoed = ws.receive_json()
        assert echoed["sender_name"] == username
