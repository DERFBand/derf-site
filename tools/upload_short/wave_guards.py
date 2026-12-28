"""Guards so one anchor short does not create duplicate platform posts."""

from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from upload_short.errors import UploadError

_MOSCOW = ZoneInfo("Europe/Moscow")

_REPO = Path(__file__).resolve().parents[2]
LEDGER = _REPO / "brand" / "short-clips" / "ledger.jsonl"


def require_single_platform_upload(*, clip_uid: str, platform: str) -> None:
    """Refuse a second publish row for the same ``clip_uid`` on one platform."""
    uid = (clip_uid or "").strip()
    plat = (platform or "").strip().lower()
    if not uid or not plat or not LEDGER.is_file():
        return
    for line in LEDGER.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError:
            continue
        if not isinstance(row, dict):
            continue
        if str(row.get("platform") or "").lower() != plat:
            continue
        if str(row.get("clip_uid") or "") == uid:
            raise UploadError(
                f"{plat} already has clip_uid {uid} ({row.get('url')}). "
                "One post per wave — do not upload twice after a partial Studio run."
            )


def require_at_most_one_tiktok_anchor_per_day(*, exclude_clip_uid: str | None = None) -> None:
    """Refuse a second *different* TikTok anchor on the same Moscow calendar day.

    Re-upload of the same ``clip_uid`` is handled by :func:`require_single_platform_upload`.
    """
    if not LEDGER.is_file():
        return
    today = datetime.now(_MOSCOW).date()
    skip_uid = (exclude_clip_uid or "").strip()
    for line in LEDGER.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError:
            continue
        if str(row.get("platform") or "").lower() != "tiktok":
            continue
        uid = str(row.get("clip_uid") or "").strip()
        if skip_uid and uid == skip_uid:
            continue
        published = str(row.get("published_at") or "").strip()
        if not published:
            continue
        try:
            when = datetime.fromisoformat(published.replace("Z", "+00:00")).astimezone(_MOSCOW).date()
        except ValueError:
            continue
        if when == today:
            raise UploadError(
                f"TikTok anchor already published today ({row.get('url') or row.get('id')}). "
                "One new TikTok per calendar day (Europe/Moscow) — no evening multi-upload batches."
            )


def require_single_youtube_upload(*, clip_uid: str) -> None:
    """Refuse a second YouTube API publish for the same ``clip_uid``.

    Args:
        clip_uid: Stable id for this clip window.

    Raises:
        UploadError: A YouTube row already exists for this anchor.
    """
    require_single_platform_upload(clip_uid=clip_uid, platform="youtube")


def clip_uid_for_set_file(set_dir: Path, file_name: str) -> str:
    """Return ``clip_uid`` from ``clip-meta.json`` when the set recorded it."""
    meta_path = set_dir / "clip-meta.json"
    if not meta_path.is_file():
        return ""
    try:
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return ""
    block = meta.get(file_name) if isinstance(meta, dict) else None
    if not isinstance(block, dict):
        return ""
    return str(block.get("clip_uid") or "").strip()