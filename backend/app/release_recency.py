from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from app.catalog_loader import catalog_constants


def release_new_max_age_days() -> int:
    raw = catalog_constants().get("release_new_max_age_days", 365)
    value = int(raw)
    if value < 1:
        return 365
    return value


def _parse_release_moment(value: Any) -> Optional[datetime]:
    if value is None:
        return None
    if isinstance(value, datetime):
        moment = value
    else:
        text = str(value).strip()
        if not text:
            return None
        if text.endswith("Z"):
            text = f"{text[:-1]}+00:00"
        try:
            moment = datetime.fromisoformat(text)
        except ValueError:
            return None
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=timezone.utc)
    return moment.astimezone(timezone.utc)


def is_release_new(
    release_date: Any,
    *,
    as_of: Optional[datetime] = None,
    max_age_days: Optional[int] = None,
) -> bool:
    moment = _parse_release_moment(release_date)
    if moment is None:
        return False
    now = as_of or datetime.now(timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)
    else:
        now = now.astimezone(timezone.utc)
    limit_days = max_age_days if max_age_days is not None else release_new_max_age_days()
    return (now - moment) <= timedelta(days=limit_days)


def pick_latest_new_release(
    releases: list[dict[str, Any]],
    *,
    as_of: Optional[datetime] = None,
    max_age_days: Optional[int] = None,
) -> Optional[dict[str, Any]]:
    for item in releases:
        if is_release_new(item.get("release_date"), as_of=as_of, max_age_days=max_age_days):
            return item
    return None