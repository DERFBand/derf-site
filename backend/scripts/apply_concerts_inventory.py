#!/usr/bin/env python3
"""Apply brand/concerts-inventory.yaml to events.json and media.json."""

from __future__ import annotations

import json
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
INVENTORY = REPO / "brand" / "concerts-inventory.json"
EVENTS = REPO / "backend" / "catalog" / "events.json"
MEDIA = REPO / "backend" / "catalog" / "media.json"


def _append_recording(description: str | None, recording_url: str, lang: str) -> str:
    line_en = f"Live recording: {recording_url}"
    line_ru = f"Запись концерта: {recording_url}"
    line = line_ru if lang == "ru" else line_en
    if description and recording_url in description:
        return description
    if description:
        return f"{description}\n\n{line}"
    return line


def main() -> None:
    data = json.loads(INVENTORY.read_text(encoding="utf-8"))
    album = data["posters_album"]
    migrate_ids = set(data.get("poster_migrate_source_ids") or [])
    patches = {row["start_at"]: row for row in data["events"]}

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
        if sid not in migrate_ids:
            continue
        item["title"] = album
        item["alt_text"] = album
        item["caption"] = album
    MEDIA.write_text(json.dumps(media, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"Updated {len(patches)} events, migrated {len(migrate_ids)} poster rows to «{album}».")


if __name__ == "__main__":
    main()