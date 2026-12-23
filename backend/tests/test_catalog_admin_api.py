"""Unified catalogue admin API (superuser only)."""
from __future__ import annotations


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


def test_catalog_admin_missing_item(client, admin_headers):
    assert (
        client.get("/api/v1/admin/catalog/events/999999", headers=admin_headers).status_code == 404
    )
    assert (
        client.patch(
            "/api/v1/admin/catalog/events/999999",
            json={"title": "Ghost"},
            headers=admin_headers,
        ).status_code
        == 404
    )
    assert (
        client.delete("/api/v1/admin/catalog/events/999999", headers=admin_headers).status_code == 404
    )


def test_events_stay_twenty_when_source_url_is_shared(client, admin_headers):
    """Regression: two concerts share one press URL on different days (lessons.md)."""
    client.post("/api/v1/admin/catalog/import", headers=admin_headers)
    assert len(client.get("/api/v1/events").json()) == 20