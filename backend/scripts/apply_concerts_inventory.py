#!/usr/bin/env python3
"""Apply brand/concerts-inventory.json to events.json and media.json."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
INVENTORY = REPO / "brand" / "concerts-inventory.json"
EVENTS = REPO / "backend" / "catalog" / "events.json"
MEDIA = REPO / "backend" / "catalog" / "media.json"
LEGACY_MEDIA_REF = "71f19897:backend/catalog/media.json"


def _append_recording(description: str | None, recording_url: str, lang: str) -> str:
    line_en = f"Live recording: {recording_url}"
    line_ru = f"Запись концерта: {recording_url}"
    line = line_ru if lang == "ru" else line_en
    if description and recording_url in description:
        return description
    if description:
        return f"{description}\n\n{line}"
    return line


def _legacy_photo_labels() -> dict[str, dict[str, str]]:
    raw = subprocess.check_output(
        ["git", "show", LEGACY_MEDIA_REF],
        cwd=REPO,
        text=True,
    )
    rows = json.loads(raw)
    out: dict[str, dict[str, str]] = {}
    for item in rows:
        sid = item.get("source_id")
        if not sid or item.get("media_type") != "photo":
            continue
        out[sid] = {
            "title": item.get("title") or "",
            "alt_text": item.get("alt_text") or "",
            "caption": item.get("caption") or "",
        }
    return out


def _label_poster(item: dict, album: str) -> None:
    item["title"] = album
    item["alt_text"] = album
    item["caption"] = album


def main() -> None:
    data = json.loads(INVENTORY.read_text(encoding="utf-8"))
    album = data["posters_album"]
    poster_ids = set(data.get("poster_album_source_ids") or [])
    # Back-compat with older manifest key name.
    poster_ids |= set(data.get("poster_migrate_source_ids") or [])
    patches = {row["start_at"]: row for row in data["events"]}
    legacy_labels = _legacy_photo_labels()

    events = json.loads(EVENTS.read_text(encoding="utf-8"))
    for event in events:
        patch = patches.get(event["start_at"])
        if not patch:
            continue
        if "source_url" in patch:
            event["source_url"] = patch["source_url"]
        if "image_url" in patch:
            event["image_url"] = patch["image_url"]
        recording = patch.get("recording_url")
        if recording:
            translations = event.get("translations") or {}
            for lang in ("en", "ru"):
                block = translations.get(lang)
                if not block:
                    continue
                block["description"] = _append_recording(
                    block.get("description"), recording, lang
                )
    EVENTS.write_text(json.dumps(events, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    media = json.loads(MEDIA.read_text(encoding="utf-8"))
    for item in media:
        sid = item.get("source_id")
        if not sid or item.get("media_type") != "photo":
            continue
        legacy = legacy_labels.get(sid)
        if legacy:
            item["title"] = legacy["title"]
            item["alt_text"] = legacy["alt_text"]
            item["caption"] = legacy["caption"]
        if sid in poster_ids:
            _label_poster(item, album)
    MEDIA.write_text(json.dumps(media, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(
        f"Updated {len(patches)} events; «{album}» labels on {len(poster_ids)} poster source_ids."
    )


if __name__ == "__main__":
    main()