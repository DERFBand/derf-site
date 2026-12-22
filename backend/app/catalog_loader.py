"""Load public catalogue seed data from ``backend/catalog/*.json``."""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any


def catalog_dir() -> Path:
    """Return the directory that holds catalogue JSON files."""
    return Path(__file__).resolve().parent.parent / "catalog"


@lru_cache(maxsize=None)
def load_catalog_json(name: str) -> Any:
    """Read and parse one catalogue JSON file by basename (e.g. ``media.json``)."""
    path = catalog_dir() / name
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def catalog_media_seed() -> list[dict]:
    return load_catalog_json("media.json")


def catalog_constants() -> dict:
    return load_catalog_json("constants.json")


def catalog_releases_seed() -> list[dict]:
    return load_catalog_json("releases.json")


def catalog_songs_seed() -> list[dict]:
    return load_catalog_json("songs.json")


def catalog_events_seed() -> list[dict]:
    return load_catalog_json("events.json")


def catalog_press_seed() -> list[dict]:
    return load_catalog_json("press.json")


def catalog_archive_press_urls() -> set[str]:
    return set(load_catalog_json("archive_press_urls.json"))


def catalog_site_links_seed() -> list[dict]:
    return load_catalog_json("site_links.json")


def catalog_site_settings_seed() -> list[dict]:
    return load_catalog_json("site_settings.json")