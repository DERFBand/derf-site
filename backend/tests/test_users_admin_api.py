"""Superuser user management API."""
from __future__ import annotations

from uuid import uuid4

from tests.conftest import auth_headers, login_token, promote_superuser, register_user


def test_users_admin_requires_superuser(client, user_headers, admin_headers):
    assert client.get("/api/v1/admin/users").status_code == 401
    assert client.get("/api/v1/admin/users", headers=user_headers).status_code == 403
    response = client.get("/api/v1/admin/users", headers=admin_headers)
    assert response.status_code == 200
    assert any(row["username"] == "catalog-admin" for row in response.json())


def test_users_admin_patch_requires_superuser(client, user_headers, admin_headers):
    username = f"member-{uuid4().hex[:8]}"
    register_user(client, username)
    me = client.get("/api/v1/auth/me", headers=auth_headers(login_token(client, username))).json()
    path = f"/api/v1/admin/users/{me['id']}"
    assert client.patch(path, json={"is_active": False}).status_code == 401
    assert client.patch(path, json={"is_active": False}, headers=user_headers).status_code == 403


def test_users_admin_patch_missing_user_returns_404(client, admin_headers):
    assert (
        client.patch(
            "/api/v1/admin/users/9999999",
            json={"is_superuser": True},
            headers=admin_headers,
        ).status_code
        == 404
    )


def test_users_admin_patch_without_fields_returns_400(client, admin_headers):
    me = client.get("/api/v1/auth/me", headers=admin_headers).json()
    assert (
        client.patch(f"/api/v1/admin/users/{me['id']}", json={}, headers=admin_headers).status_code == 400
    )


def test_users_admin_patch_superuser_and_active(client, admin_headers):
    username = f"member-{uuid4().hex[:8]}"
    register_user(client, username)
    token = login_token(client, username)
    member_headers = auth_headers(token)
    me = client.get("/api/v1/auth/me", headers=member_headers).json()
    user_id = me["id"]
    assert me["is_superuser"] is False

    promoted = client.patch(
        f"/api/v1/admin/users/{user_id}",
        json={"is_superuser": True},
        headers=admin_headers,
    )
    assert promoted.status_code == 200
    assert promoted.json()["is_superuser"] is True

    demoted = client.patch(
        f"/api/v1/admin/users/{user_id}",
        json={"is_superuser": False},
        headers=admin_headers,
    )
    assert demoted.status_code == 200
    assert demoted.json()["is_superuser"] is False

    deactivated = client.patch(
        f"/api/v1/admin/users/{user_id}",
        json={"is_active": False},
        headers=admin_headers,
    )
    assert deactivated.status_code == 200
    assert deactivated.json()["is_active"] is False


def test_users_admin_cannot_remove_last_superuser(client, admin_headers):
    me = client.get("/api/v1/auth/me", headers=admin_headers).json()
    users = client.get("/api/v1/admin/users", headers=admin_headers).json()
    for row in users:
        if row["id"] != me["id"] and row["is_superuser"]:
            client.patch(
                f"/api/v1/admin/users/{row['id']}",
                json={"is_superuser": False},
                headers=admin_headers,
            )
    response = client.patch(
        f"/api/v1/admin/users/{me['id']}",
        json={"is_superuser": False},
        headers=admin_headers,
    )
    assert response.status_code == 400


def test_users_admin_cannot_deactivate_self(client, admin_headers):
    me = client.get("/api/v1/auth/me", headers=admin_headers).json()
    response = client.patch(
        f"/api/v1/admin/users/{me['id']}",
        json={"is_active": False},
        headers=admin_headers,
    )
    assert response.status_code == 400