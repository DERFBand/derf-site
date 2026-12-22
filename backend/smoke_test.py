from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

if not os.environ.get("SECRET_KEY"):
    os.environ["SECRET_KEY"] = "smoke-test-secret-key"

from fastapi.testclient import TestClient

from app.main import app

BACKEND_ROOT = Path(__file__).resolve().parent
CATALOG = BACKEND_ROOT / "catalog"


def _golden() -> dict:
    return json.loads((CATALOG / "golden_fingerprint.json").read_text(encoding="utf-8"))


def _run_catalog_safety_checks(golden: dict) -> None:
    subprocess.run(
        [sys.executable, str(BACKEND_ROOT / "scripts" / "verify_catalog_parity.py")],
        cwd=BACKEND_ROOT,
        check=True,
    )
    fingerprint = subprocess.run(
        [sys.executable, str(BACKEND_ROOT / "scripts" / "catalog_fingerprint.py")],
        cwd=BACKEND_ROOT,
        env={**os.environ, "PYTHONPATH": str(BACKEND_ROOT)},
        capture_output=True,
        text=True,
        check=True,
    )
    snapshot = json.loads(fingerprint.stdout)
    for key, expected in golden.items():
        assert snapshot[key] == expected, f"{key}: {snapshot[key]} != {expected}"


def main() -> None:
    golden = _golden()
    _run_catalog_safety_checks(golden)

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

        events = client.get("/api/v1/events")
        assert events.status_code == 200
        assert len(events.json()) == 20

        media = client.get("/api/v1/media/list")
        assert media.status_code == 200
        rows = media.json()
        videos = [row for row in rows if row.get("media_type") == "video"]
        assert len(rows) == golden["media"]
        assert len(videos) == golden["videos"]

        links = client.get("/api/v1/content/links", params={"lang": "en"})
        assert links.status_code == 200
        keys = {item["key"] for item in links.json()}
        assert {"telegram", "bandlink", "bandlink-hideout", "spotify", "zvuk", "youtube-music"}.issubset(keys)

        settings = client.get("/api/v1/content/settings", params={"lang": "en"})
        assert settings.status_code == 200
        assert settings.json().get("values", {}).get("site_name")


if __name__ == "__main__":
    main()