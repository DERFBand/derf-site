from __future__ import annotations

from uuid import uuid4

from tests.conftest import auth_headers, login_token, promote_superuser, register_user

ARCHIVE_TITLES = {
    "Как записывать рок и метал",
    "Какие пять песен играть",
    "Звук на JamFest в Money Honey",
    "Что за образ в «Ловце»",
    "Бас на репетиции «Вампира»",
    "Концерт без басиста",
}


def _archive_threads(client):
    threads = client.get("/api/v1/forum/threads").json()
    return [thread for thread in threads if thread["title"] in ARCHIVE_TITLES]


def test_startup_seeds_the_six_vk_threads(client):
    threads = _archive_threads(client)
    assert {thread["title"] for thread in threads} == ARCHIVE_TITLES
    assert all(
        thread["source_url"].startswith("https://vk.com/wall-211531138_") for thread in threads
    )

    recording = next(
        thread for thread in threads if thread["title"] == "Как записывать рок и метал"
    )
    posts = client.get(f"/api/v1/forum/threads/{recording['id']}/posts").json()
    assert posts[0]["author_name"] == "D.E.R.F."
    assert posts[0]["vk_user_id"] == -211531138
    assert posts[0]["author_id"] is None
    alexey = [post for post in posts if post["vk_user_id"] == 67852]
    assert alexey
    assert all(post["author_id"] is None for post in alexey)
    pavel = next(post for post in posts if post["author_name"] == "Павел Филиппов")
    reply = next(post for post in posts if post["parent_id"] == pavel["id"])
    assert reply["parent_author_name"] == "Павел Филиппов"


def test_archive_thread_detail_matches_the_list_summary(client):
    listed = _archive_threads(client)
    lovets = next(thread for thread in listed if thread["title"] == "Что за образ в «Ловце»")
    detail = client.get(f"/api/v1/forum/threads/{lovets['id']}")
    assert detail.status_code == 200
    payload = detail.json()
    assert payload["reply_count"] == lovets["reply_count"]
    assert payload["reply_count"] > 0
    assert payload["starter_author_name"] == lovets["starter_author_name"]
    assert payload["starter_author_name"]
    assert payload["starter_author_id"] == lovets["starter_author_id"]
    assert payload["starter_vk_user_id"] == lovets["starter_vk_user_id"]


def test_seed_forum_archive_is_idempotent(client):
    async def seed_again() -> int:
        from sqlmodel import select

        from app.db.session import AsyncSessionLocal
        from app.forum_archive import seed_forum_archive
        from app.models import Thread

        await seed_forum_archive()
        async with AsyncSessionLocal() as session:
            result = await session.exec(select(Thread).where(Thread.vk_post_id.is_not(None)))
            return len(result.all())

    assert client.portal.call(seed_again) == 6


def test_admin_vk_link_claims_alexey_posts(client):
    username = f"admin-{uuid4().hex[:8]}"
    register_user(client, username)
    promote_superuser(client, username)

    async def link() -> None:
        from app.forum_archive import link_admin_vk_account

        await link_admin_vk_account(username)

    client.portal.call(link)
    token = login_token(client, username)
    me = client.get("/api/v1/auth/me", headers=auth_headers(token)).json()
    assert me["vk_user_id"] == 67852
    assert me["display_name"] == "Алексей Добров"

    recording = next(
        thread
        for thread in _archive_threads(client)
        if thread["title"] == "Как записывать рок и метал"
    )
    posts = client.get(f"/api/v1/forum/threads/{recording['id']}/posts").json()
    alexey = [post for post in posts if post["vk_user_id"] == 67852]
    assert alexey
    assert all(post["author_id"] == me["id"] for post in alexey)
    community = next(post for post in posts if post["vk_user_id"] == -211531138)
    assert community["author_id"] is None


def test_vk_login_claims_matching_archive_posts(client, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "VK_APP_ID", "1")
    monkeypatch.setattr(settings, "VK_APP_SECRET", "secret")
    monkeypatch.setattr(settings, "VK_REDIRECT_URI", "http://test/api/v1/auth/vk/callback")

    async def fake_exchange(code: str):
        assert code == "ok-code"
        return {"access_token": "vk-token", "user_id": 2487209}

    async def fake_profile(access_token: str, user_id: int):
        assert access_token == "vk-token"
        assert user_id == 2487209
        return {"id": 2487209, "first_name": "Даша", "last_name": "Кучко"}

    monkeypatch.setattr("app.api.v1.auth.exchange_vk_code", fake_exchange)
    monkeypatch.setattr("app.api.v1.auth.fetch_vk_profile", fake_profile)

    from app.vk_oauth import create_vk_state

    start = client.get("/api/v1/auth/vk/start", follow_redirects=False)
    assert start.status_code == 302
    assert "oauth.vk.com/authorize" in start.headers["location"]

    callback = client.get(
        "/api/v1/auth/vk/callback",
        params={"code": "ok-code", "state": create_vk_state()},
        follow_redirects=False,
    )
    assert callback.status_code == 302
    location = callback.headers["location"]
    assert "#vk_token=" in location
    token = location.split("#vk_token=", 1)[1]
    me = client.get("/api/v1/auth/me", headers=auth_headers(token)).json()
    assert me["vk_user_id"] == 2487209
    assert me["display_name"] == "Даша Кучко"

    jamfest = next(
        thread
        for thread in _archive_threads(client)
        if thread["title"] == "Звук на JamFest в Money Honey"
    )
    posts = client.get(f"/api/v1/forum/threads/{jamfest['id']}/posts").json()
    dasha = [post for post in posts if post["vk_user_id"] == 2487209]
    assert dasha
    assert all(post["author_id"] == me["id"] for post in dasha)

    password_login = client.post(
        "/api/v1/auth/login", json={"username": me["username"], "password": "secret123"}
    )
    assert password_login.status_code == 401


def test_vk_start_returns_503_when_unconfigured(client):
    status = client.get("/api/v1/auth/vk/status")
    assert status.status_code == 200
    assert status.json() == {"configured": False}
    start = client.get("/api/v1/auth/vk/start")
    assert start.status_code == 503


def test_owner_can_edit_and_stranger_cannot(client):
    owner = f"owner-{uuid4().hex[:8]}"
    stranger = f"stranger-{uuid4().hex[:8]}"
    register_user(client, owner)
    register_user(client, stranger)
    owner_token = login_token(client, owner)
    stranger_token = login_token(client, stranger)

    thread = client.post(
        "/api/v1/forum/threads", json={"title": "Edit me"}, headers=auth_headers(owner_token)
    )
    post = client.post(
        f"/api/v1/forum/threads/{thread.json()['id']}/posts",
        json={"content": "Original"},
        headers=auth_headers(owner_token),
    )
    post_id = post.json()["id"]

    denied = client.post(
        f"/api/v1/forum/posts/{post_id}/edit",
        json={"content": "Hacked"},
        headers=auth_headers(stranger_token),
    )
    assert denied.status_code == 403

    edited = client.post(
        f"/api/v1/forum/posts/{post_id}/edit",
        json={"content": "Updated"},
        headers=auth_headers(owner_token),
    )
    assert edited.status_code == 200
    assert edited.json()["content"] == "Updated"
    assert edited.json()["edited_at"]
    assert edited.json()["author_name"] == owner


def test_superuser_can_edit_community_posts(client):
    member = f"member-{uuid4().hex[:8]}"
    admin = f"admin-{uuid4().hex[:8]}"
    register_user(client, member)
    register_user(client, admin)
    promote_superuser(client, admin)
    member_token = login_token(client, member)
    admin_token = login_token(client, admin)

    jamfest = next(
        thread
        for thread in _archive_threads(client)
        if thread["title"] == "Звук на JamFest в Money Honey"
    )
    posts = client.get(f"/api/v1/forum/threads/{jamfest['id']}/posts").json()
    community = next(
        post
        for post in posts
        if post["vk_user_id"] == -211531138 and post["author_name"] == "D.E.R.F."
    )

    denied = client.post(
        f"/api/v1/forum/posts/{community['id']}/edit",
        json={"content": "Nope"},
        headers=auth_headers(member_token),
    )
    assert denied.status_code == 403

    edited = client.post(
        f"/api/v1/forum/posts/{community['id']}/edit",
        json={"content": community["content"]},
        headers=auth_headers(admin_token),
    )
    assert edited.status_code == 200
    assert edited.json()["author_name"] == "D.E.R.F."
