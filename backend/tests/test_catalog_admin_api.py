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


def _create_payload(resource: str) -> dict:
    token = uuid4().hex[:10]
    if resource == "events":
        return {
            "title": f"Audit delete {token}",
            "venue": "Test",
            "city": "Test",
            "start_at": "2099-06-01T20:00:00",
            "source_url": f"https://example.com/audit-event-{token}",
        }
    if resource == "songs":
        return {"slug": f"audit-delete-{token}", "title": "Audit delete", "sort_order": 9999}
    if resource == "releases":
        return {
            "slug": f"audit-delete-{token}",
            "title": "Audit delete",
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
            "url": f"/assets/audit-delete-{token}.jpg",
            "title": "Audit delete",
            "is_featured": False,
        }
    if resource == "site-links":
        return {
            "key": f"audit_delete_{token}",
            "label": "Audit",
            "url": f"https://example.com/{token}",
            "sort_order": 9999,
        }
    if resource == "site-settings":
        return {"key": f"audit_delete_{token}", "value": "audit", "lang": "en"}
    raise AssertionError(resource)


def test_catalog_admin_requires_superuser(client, user_headers, admin_headers):
    assert client.get("/api/v1/admin/catalog/resources").status_code == 401
    assert client.get("/api/v1/admin/catalog/resources", headers=user_headers).status_code == 403

    response = client.get("/api/v1/admin/catalog/resources", headers=admin_headers)
    assert response.status_code == 200
    assert "songs" in response.json()["resources"]


def test_song_crud_roundtrip(client, admin_headers):
    payload = {
        "slug": "api-crud-test-song",
        "title": "API CRUD Test",
        "sort_order": 999,
    }
    created = client.post("/api/v1/admin/catalog/songs", json=payload, headers=admin_headers)
    assert created.status_code == 200
    song_id = created.json()["id"]

    listed = client.get("/api/v1/admin/catalog/songs", headers=admin_headers)
    assert any(row["id"] == song_id for row in listed.json())

    patched = client.patch(
        f"/api/v1/admin/catalog/songs/{song_id}",
        json={"title": "API CRUD Test (updated)"},
        headers=admin_headers,
    )
    assert patched.status_code == 200
    assert patched.json()["title"] == "API CRUD Test (updated)"

    deleted = client.delete(f"/api/v1/admin/catalog/songs/{song_id}", headers=admin_headers)
    assert deleted.status_code == 204

    missing = client.get(f"/api/v1/admin/catalog/songs/{song_id}", headers=admin_headers)
    assert missing.status_code == 404


def test_catalog_import_is_idempotent(client, admin_headers):
    assert len(client.get("/api/v1/events").json()) == 20
    before_events = len(client.get("/api/v1/events").json())
    response = client.post("/api/v1/admin/catalog/import", headers=admin_headers)
    assert response.status_code == 200
    assert len(client.get("/api/v1/events").json()) == before_events


def test_catalog_admin_unknown_resource(client, admin_headers):
    assert client.get("/api/v1/admin/catalog/not-a-resource", headers=admin_headers).status_code == 404


@pytest.mark.parametrize("resource", CATALOG_RESOURCES)
def test_catalog_admin_delete_missing_item(client, admin_headers, resource: str):
    missing_id = 9_999_999
    assert (
        client.get(f"/api/v1/admin/catalog/{resource}/{missing_id}", headers=admin_headers).status_code
        == 404
    )
    assert (
        client.delete(f"/api/v1/admin/catalog/{resource}/{missing_id}", headers=admin_headers).status_code
        == 404
    )


@pytest.mark.parametrize("resource", CATALOG_RESOURCES)
def test_catalog_admin_create_then_delete(client, admin_headers, resource: str):
    payload = _create_payload(resource)
    created = client.post(f"/api/v1/admin/catalog/{resource}", json=payload, headers=admin_headers)
    assert created.status_code == 200, created.text
    item_id = created.json()["id"]

    deleted = client.delete(f"/api/v1/admin/catalog/{resource}/{item_id}", headers=admin_headers)
    assert deleted.status_code == 204

    assert (
        client.get(f"/api/v1/admin/catalog/{resource}/{item_id}", headers=admin_headers).status_code == 404
    )


def test_events_stay_twenty_when_source_url_is_shared(client, admin_headers):
    """Regression: two concerts share one press URL on different days (lessons.md)."""
    client.post("/api/v1/admin/catalog/import", headers=admin_headers)
    assert len(client.get("/api/v1/events").json()) == 20