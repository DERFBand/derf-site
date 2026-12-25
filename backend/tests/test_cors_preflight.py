"""CORS preflight for catalog XHR (issue #286)."""

from __future__ import annotations


def test_options_preflight_allows_local_dev_origin(client) -> None:
    response = client.options(
        "/api/v1/content/home",
        params={"lang": "ru"},
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "x-requested-with, content-type",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"
    allow_headers = response.headers["access-control-allow-headers"].lower()
    assert "content-type" in allow_headers
    assert "x-requested-with" in allow_headers
