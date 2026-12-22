"""Catalog JSON on disk matches what seeding and API tests expect."""
from __future__ import annotations

import json
from pathlib import Path

from app.catalog_loader import (
    catalog_archive_press_urls,
    catalog_constants,
    catalog_events_seed,
    catalog_media_seed,
    catalog_press_seed,
    catalog_releases_seed,
    catalog_site_links_seed,
    catalog_site_settings_seed,
    catalog_songs_seed,
    catalog_dir,
)


def test_catalog_directory_contains_required_json_files():
    names = {
        "media.json",
        "releases.json",
        "songs.json",
        "events.json",
        "press.json",
        "archive_press_urls.json",
        "site_links.json",
        "site_settings.json",
        "constants.json",
    }
    present = {path.name for path in catalog_dir().iterdir() if path.suffix == ".json"}
    assert names <= present


def test_catalog_json_entry_counts():
    assert len(catalog_media_seed()) == 528
    assert len(catalog_releases_seed()) == 2
    assert len(catalog_songs_seed()) == 13
    assert len(catalog_events_seed()) == 20
    assert len(catalog_press_seed()) == 5
    assert len(catalog_archive_press_urls()) == 2
    assert len(catalog_site_links_seed()) == 19
    assert len(catalog_site_settings_seed()) == 9

    constants = catalog_constants()
    assert tuple(constants["catalog_langs"]) == ("de", "en", "ru", "fr")
    assert set(constants["release_streaming_urls"]) == {"UXd3W", "SJMpv"}


def test_media_json_items_have_required_keys():
    sample = catalog_media_seed()[0]
    for key in ("url", "media_type", "title", "alt_text", "source", "is_featured"):
        assert key in sample


def test_events_json_parse_as_utf8_without_bom():
    path = catalog_dir() / "events.json"
    raw = path.read_bytes()
    assert not raw.startswith(b"\xef\xbb\xbf")
    json.loads(raw.decode("utf-8"))


def test_golden_fingerprint_file_matches_counts():
    golden = json.loads((catalog_dir() / "golden_fingerprint.json").read_text(encoding="utf-8"))
    assert len(catalog_media_seed()) == golden["media"]
    assert len(catalog_events_seed()) == golden["events"]
    assert len(catalog_songs_seed()) == golden["songs"]


def test_legacy_content_sha256_manifest_covers_catalog_files():
    manifest = json.loads((catalog_dir() / "legacy_content_sha256.json").read_text(encoding="utf-8"))
    import hashlib

    for name, expected in manifest.items():
        if name.startswith("_"):
            continue
        path = catalog_dir() / name
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        assert digest == expected, name