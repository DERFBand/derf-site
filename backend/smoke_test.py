from __future__ import annotations

import os

if not os.environ.get("SECRET_KEY"):
    os.environ["SECRET_KEY"] = "smoke-test-secret-key"

from fastapi.testclient import TestClient

from app.main import app


def main() -> None:
    with TestClient(app) as client:
        health = client.get("/health")
        assert health.status_code == 200
        assert health.json().get("status") == "ok"

        home = client.get("/api/v1/content/home", params={"lang": "en"})
        assert home.status_code == 200
        latest = home.json().get("latest_release")
        assert latest is not None
        assert latest.get("title") == "Vollständig"

        songs = client.get("/api/v1/content/songs")
        assert songs.status_code == 200
        assert len(songs.json()) == 13

        links = client.get("/api/v1/content/links", params={"lang": "en"})
        assert links.status_code == 200
        keys = {item["key"] for item in links.json()}
        assert {"telegram", "bandlink", "bandlink-hideout", "spotify", "zvuk", "youtube-music"}.issubset(keys)

        settings = client.get("/api/v1/content/settings", params={"lang": "en"})
        assert settings.status_code == 200
        assert settings.json().get("values", {}).get("site_name")


if __name__ == "__main__":
    main()
