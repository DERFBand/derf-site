"""Pick homepage featured media from the latest past concert with catalogue assets."""

from __future__ import annotations

import re
from datetime import datetime, timedelta
from typing import Any

from app.show_time import as_show_datetime, is_upcoming_show, show_now

HOME_FEATURED_GIG_LOOKBACK_DAYS = 120

_VK_VIDEO_ID = re.compile(r"(?:video|clip)(?:-?\d+)?_(\d+)", re.IGNORECASE)
_VK_THUMB_ID = re.compile(r"vk-(\d+)\.jpg", re.IGNORECASE)


def _event_day_label(start_at: Any) -> str | None:
    start = as_show_datetime(start_at)
    if start is None:
        return None
    return start.date().isoformat()


def _vk_asset_id(value: str | None) -> str | None:
    if not value:
        return None
    match = _VK_VIDEO_ID.search(value) or _VK_THUMB_ID.search(value)
    return match.group(1) if match else None


def _media_matches_event(event: dict[str, Any], item: dict[str, Any]) -> bool:
    image_url = (event.get("image_url") or "").strip()
    source_url = (event.get("source_url") or "").strip()
    day = _event_day_label(event.get("start_at"))
    haystack = " ".join(
        part
        for part in (
            item.get("title"),
            item.get("alt_text"),
            item.get("album_title"),
            item.get("caption"),
        )
        if part
    )

    if image_url:
        if item.get("url") == image_url or item.get("thumbnail_url") == image_url:
            return True
        image_id = _vk_asset_id(image_url)
        if image_id and image_id == item.get("source_id"):
            return True

    source_id = _vk_asset_id(source_url)
    item_id = item.get("source_id") or _vk_asset_id(item.get("url") or "")
    if source_id and item_id == source_id:
        return True

    return bool(day and day in haystack)


def _past_events_newest_first(
    events: list[dict[str, Any]],
    now: datetime | str | None = None,
) -> list[dict[str, Any]]:
    current = as_show_datetime(now) if now is not None else show_now()
    if current is None:
        return []
    ordered = sorted(events, key=lambda row: row.get("start_at") or "", reverse=True)
    recent: list[dict[str, Any]] = []
    for event in ordered:
        if event.get("is_cancelled"):
            continue
        if is_upcoming_show(event.get("start_at"), now=current):
            continue
        start = as_show_datetime(event.get("start_at"))
        if start is None:
            continue
        if (current - start) > timedelta(days=HOME_FEATURED_GIG_LOOKBACK_DAYS):
            continue
        if not (event.get("image_url") or event.get("source_url")):
            continue
        recent.append(event)
    return recent


def _rank_event_media(event: dict[str, Any], matches: list[dict[str, Any]]) -> list[dict[str, Any]]:
    image_url = (event.get("image_url") or "").strip()
    preferred_id = _vk_asset_id(image_url)

    def sort_key(item: dict[str, Any]) -> tuple[int, int, str]:
        thumb_hit = 1 if image_url and item.get("thumbnail_url") == image_url else 0
        url_hit = 1 if image_url and item.get("url") == image_url else 0
        id_hit = 1 if preferred_id and item.get("source_id") == preferred_id else 0
        video_rank = 0 if item.get("media_type") == "video" else 1
        return (-(thumb_hit + url_hit + id_hit), video_rank, item.get("title") or "")

    return sorted(matches, key=sort_key)


def select_home_featured_media(
    events: list[dict[str, Any]],
    media_items: list[dict[str, Any]],
    *,
    now: datetime | str | None = None,
    limit: int = 6,
) -> list[dict[str, Any]]:
    """Return gallery rows for the home featured strip."""
    for event in _past_events_newest_first(events, now=now):
        matches = [item for item in media_items if _media_matches_event(event, item)]
        if matches:
            return _rank_event_media(event, matches)[:limit]

    flagged = [item for item in media_items if item.get("is_featured")]
    return flagged[:limit]
