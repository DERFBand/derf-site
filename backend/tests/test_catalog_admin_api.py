"""Unified catalogue admin API (superuser only)."""

from __future__ import annotations

from uuid import uuid4

import pytest

CATALOG_RESOURCES = (
    "events",
    "songs",
    "releases",
    "press",
    "media",
    "site-links",
    "site-settings",
)


def _token() -> str:
    return uuid4().hex[:10]


def _create_payload(resource: str, token: str | None = None) -> dict:
    token = token or _token()
    if resource == "events":
        return {
            "title": f"Audit CRUD {token}",
            "venue": "Test",
            "city": "Test",
            "start_at": "2099-06-01T20:00:00",
            "source_url": f"https://example.com/audit-event-{token}",
        }
    if resource == "songs":
        return {"slug": f"audit-crud-{token}", "title": "Audit CRUD", "sort_order": 9999}
    if resource == "releases":
        return {
            "slug": f"audit-crud-{token}",
            "title": "Audit CRUD",
            "sort_order": 9999,
            "release_date": "2099-01-01T00:00:00",
        }
    if resource == "press":
        return {
            "url": f"https://example.com/audit-press-{token}",
            "kind": "article",
            "translations": {"en": {"title": "Audit press"}},
        }
    if resource == "media":
        return {
            "media_type": "photo",
            "source": "local",
            "url": f"/assets/audit-crud-{token}.jpg",
            "title": "Audit CRUD",
            "is_featured": False,
        }
    if resource == "site-links":
        return {
            "key": f"audit_crud_{token}",
            "label": "Audit",
            "url": f"https://example.com/{token}",
            "sort_order": 9999,
        }
    if resource == "site-settings":
        return {"key": f"audit_crud_{token}", "value": "audit", "lang": "en"}
    raise AssertionError(resource)


def _patch_payload(resource: str, token: str) -> dict:
    updated = f"Audit CRUD updated {token}"
    if resource == "events":
        return {"title": updated}
    if resource == "songs":
        return {"title": updated}
    if resource == "releases":
        return {"title": updated}
    if resource == "press":
        return {"translations": {"en": {"title": updated}}}
    if resource == "media":
        return {"title": updated}
    if resource == "site-links":
        return {"label": updated}
    if resource == "site-settings":
        return {"value": updated}
    raise AssertionError(resource)


def _assert_visible_on_public_api(client, resource: str, body: dict, token: str) -> None:
    """Admin writes must surface on the same public routes the site uses."""
    if resource == "events":
        title = f"Audit CRUD {token}"
        assert any(row.get("title") == title for row in client.get("/api/v1/events").json())
        return
    if resource == "songs":
        slug = body["slug"]
        assert any(row.get("slug") == slug for row in client.get("/api/v1/content/songs").json())
        return
    if resource == "releases":
        slug = body["slug"]
        rows = client.get("/api/v1/content/releases", params={"lang": "en"}).json()
        assert any(row.get("slug") == slug for row in rows)
        return
    if resource == "press":
        url = body["url"]
        rows = client.get("/api/v1/content/press", params={"lang": "en"}).json()
        assert any(row.get("url") == url for row in rows)
        return
    if resource == "media":
        url = body["url"]
        rows = client.get("/api/v1/media/list").json()
        assert any(row.get("url") == url for row in rows)
        return
    if resource == "site-links":
        key = body["key"]
        rows = client.get("/api/v1/content/links", params={"lang": "en"}).json()
        assert any(row.get("key") == key for row in rows)
        return
    if resource == "site-settings":
        key = body["key"]
        values = client.get("/api/v1/content/settings", params={"lang": "en"}).json()["values"]
        assert values.get(key) == body["value"]
        return
    raise AssertionError(resource)


def _assert_absent_from_public_api(client, resource: str, body: dict, token: str) -> None:
    if resource == "events":
        title = f"Audit CRUD {token}"
        assert not any(row.get("title") == title for row in client.get("/api/v1/events").json())
        return
    if resource == "songs":
        slug = body["slug"]
        assert not any(
            row.get("slug") == slug for row in client.get("/api/v1/content/songs").json()
        )
        return
    if resource == "releases":
        slug = body["slug"]
        rows = client.get("/api/v1/content/releases", params={"lang": "en"}).json()
        assert not any(row.get("slug") == slug for row in rows)
        return
    if resource == "press":
        url = body["url"]
        rows = client.get("/api/v1/content/press", params={"lang": "en"}).json()
        assert not any(row.get("url") == url for row in rows)
        return
    if resource == "media":
        url = body["url"]
        rows = client.get("/api/v1/media/list").json()
        assert not any(row.get("url") == url for row in rows)
        return
    if resource == "site-links":
        key = body["key"]
        rows = client.get("/api/v1/content/links", params={"lang": "en"}).json()
        assert not any(row.get("key") == key for row in rows)
        return
    if resource == "site-settings":
        key = body["key"]
        values = client.get("/api/v1/content/settings", params={"lang": "en"}).json()["values"]
        assert key not in values
        return
    raise AssertionError(resource)


def _assert_patch_applied(resource: str, body: dict, token: str) -> None:
    updated = f"Audit CRUD updated {token}"
    if resource == "press":
        assert body["translations"]["en"]["title"] == updated
        return
    if resource == "site-links":
        assert body["label"] == updated
        return
    if resource == "site-settings":
        assert body["value"] == updated
        return
    assert body["title"] == updated


def test_catalog_admin_requires_superuser(client, user_headers, admin_headers):
    assert client.get("/api/v1/admin/catalog/resources").status_code == 401
    assert client.get("/api/v1/admin/catalog/resources", headers=user_headers).status_code == 403

    response = client.get("/api/v1/admin/catalog/resources", headers=admin_headers)
    assert response.status_code == 200
    assert set(response.json()["resources"]) == set(CATALOG_RESOURCES)


@pytest.mark.parametrize("resource", CATALOG_RESOURCES)
def test_catalog_admin_post_requires_superuser(client, user_headers, resource: str):
    payload = _create_payload(resource)
    path = f"/api/v1/admin/catalog/{resource}"
    assert client.post(path, json=payload).status_code == 401
    assert client.post(path, json=payload, headers=user_headers).status_code == 403


@pytest.mark.parametrize("resource", CATALOG_RESOURCES)
def test_catalog_admin_crud_roundtrip(client, admin_headers, resource: str):
    token = _token()
    payload = _create_payload(resource, token)
    created = client.post(f"/api/v1/admin/catalog/{resource}", json=payload, headers=admin_headers)
    assert created.status_code == 200, created.text
    created_body = created.json()
    item_id = created_body["id"]
    _assert_visible_on_public_api(client, resource, payload, token)

    listed = client.get(f"/api/v1/admin/catalog/{resource}", headers=admin_headers)
    assert listed.status_code == 200
    assert any(row["id"] == item_id for row in listed.json())

    got = client.get(f"/api/v1/admin/catalog/{resource}/{item_id}", headers=admin_headers)
    assert got.status_code == 200
    assert got.json()["id"] == item_id

    patched = client.patch(
        f"/api/v1/admin/catalog/{resource}/{item_id}",
        json=_patch_payload(resource, token),
        headers=admin_headers,
    )
    assert patched.status_code == 200, patched.text
    _assert_patch_applied(resource, patched.json(), token)

    deleted = client.delete(f"/api/v1/admin/catalog/{resource}/{item_id}", headers=admin_headers)
    assert deleted.status_code == 204
    _assert_absent_from_public_api(client, resource, payload, token)

    assert (
        client.get(f"/api/v1/admin/catalog/{resource}/{item_id}", headers=admin_headers).status_code
        == 404
    )


def test_catalog_import_is_idempotent(client, admin_headers):
    assert len(client.get("/api/v1/events").json()) == 20
    before_events = len(client.get("/api/v1/events").json())
    response = client.post("/api/v1/admin/catalog/import", headers=admin_headers)
    assert response.status_code == 200
    assert len(client.get("/api/v1/events").json()) == before_events


def test_catalog_admin_unknown_resource(client, admin_headers):
    assert (
        client.get("/api/v1/admin/catalog/not-a-resource", headers=admin_headers).status_code == 404
    )


@pytest.mark.parametrize("resource", CATALOG_RESOURCES)
def test_catalog_admin_missing_item_returns_404(client, admin_headers, resource: str):
    missing_id = 9_999_999
    patch_body = _patch_payload(resource, "missing")
    assert (
        client.get(
            f"/api/v1/admin/catalog/{resource}/{missing_id}", headers=admin_headers
        ).status_code
        == 404
    )
    assert (
        client.patch(
            f"/api/v1/admin/catalog/{resource}/{missing_id}",
            json=patch_body,
            headers=admin_headers,
        ).status_code
        == 404
    )
    assert (
        client.delete(
            f"/api/v1/admin/catalog/{resource}/{missing_id}", headers=admin_headers
        ).status_code
        == 404
    )


def test_events_stay_twenty_when_source_url_is_shared(client, admin_headers):
    """Regression: two concerts share one press URL on different days (lessons.md)."""
    client.post("/api/v1/admin/catalog/import", headers=admin_headers)
    assert len(client.get("/api/v1/events").json()) == 20
