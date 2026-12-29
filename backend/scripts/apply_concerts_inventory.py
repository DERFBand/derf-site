#!/usr/bin/env python3
"""Apply brand/concerts-inventory.json to events.json and media.json."""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
INVENTORY = REPO / "brand" / "concerts-inventory.json"
EVENTS = REPO / "backend" / "catalog" / "events.json"
MEDIA = REPO / "backend" / "catalog" / "media.json"
LEGACY_MEDIA_REF = "71f19897:backend/catalog/media.json"
VK_PHOTO_RE = re.compile(r"/(457\d+)\.jpg$")
POSTER_LABELS_OUT = REPO / "frontend" / "src" / "lib" / "posterEventLabels.json"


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


def _label_album(item: dict, album: str) -> None:
    item["title"] = album
    item["alt_text"] = album
    item["caption"] = album


def _photo_row(
    url: str,
    *,
    album: str,
    source: str = "site",
    source_id: str | None = None,
) -> dict:
    return {
        "media_type": "photo",
        "source": source,
        "source_id": source_id,
        "url": url,
        "thumbnail_url": url,
        "title": album,
        "alt_text": album,
        "caption": album,
        "lang": None,
        "is_featured": False,
    }


def _ensure_event_poster_media(media: list[dict], events: list[dict], album: str) -> int:
    """Add gallery rows for concert poster files referenced by events but missing from media.json."""
    urls = {item["url"] for item in media if item.get("url")}
    added = 0
    for event in events:
        image_url = event.get("image_url")
        if not image_url or not image_url.startswith("/assets/gallery/photos/"):
            continue
        if not image_url.endswith(".jpg"):
            continue
        if image_url in urls:
            continue
        match = VK_PHOTO_RE.search(image_url)
        source_id = match.group(1) if match else None
        source = "vk" if source_id else "site"
        media.append(_photo_row(image_url, album=album, source=source, source_id=source_id))
        urls.add(image_url)
        added += 1
    return added


def main() -> None:
    data = json.loads(INVENTORY.read_text(encoding="utf-8"))
    album = data["posters_album"]
    poster_ids = set(data.get("poster_album_source_ids") or [])
    poster_ids |= set(data.get("poster_migrate_source_ids") or [])
    overrides: dict[str, str] = dict(data.get("photo_album_overrides") or {})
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
    added = _ensure_event_poster_media(media, events, album)

    for item in media:
        sid = item.get("source_id")
        if not sid or item.get("media_type") != "photo":
            continue
        override = overrides.get(sid)
        if override:
            _label_album(item, override)
            continue
        if sid in poster_ids:
            _label_album(item, album)
            continue
        legacy = legacy_labels.get(sid)
        if legacy:
            item["title"] = legacy["title"]
            item["alt_text"] = legacy["alt_text"]
            item["caption"] = legacy["caption"]
    MEDIA.write_text(json.dumps(media, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    labels: dict[str, dict[str, str]] = {}
    poster_urls = {
        row["image_url"]
        for row in data["events"]
        if row.get("image_url", "").startswith("/assets/gallery/photos/")
    }
    for event in events:
        image_url = event.get("image_url")
        if image_url not in poster_urls:
            continue
        match = VK_PHOTO_RE.search(image_url or "")
        if not match:
            continue
        sid = match.group(1)
        translations = event.get("translations") or {}
        labels[sid] = {
            "en": (translations.get("en") or {}).get("title") or "",
            "ru": (translations.get("ru") or {}).get("title") or "",
        }
    POSTER_LABELS_OUT.write_text(
        json.dumps(labels, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    print(
        f"Updated {len(patches)} events; added {added} poster files to media.json; "
        f"«{album}» labels on {len(poster_ids)} poster source_ids; "
        f"{len(overrides)} photo album overrides."
    )


if __name__ == "__main__":
    main()