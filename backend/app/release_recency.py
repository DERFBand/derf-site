"""Pick recent releases for home and press surfaces."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any

from app.catalog_loader import catalog_constants


def release_new_max_age_days() -> int:
    """Release new max age days."""

    raw = catalog_constants().get("release_new_max_age_days", 90)
    value = int(raw)
    if value < 1:
        return 90
    return value


def _parse_release_moment(value: Any) -> datetime | None:
    """Parse release moment."""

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
        moment = moment.replace(tzinfo=UTC)
    return moment.astimezone(UTC)


def is_release_new(
    release_date: Any,
    *,
    as_of: datetime | None = None,
    max_age_days: int | None = None,
) -> bool:
    """Is release new."""

    moment = _parse_release_moment(release_date)
    if moment is None:
        return False
    now = as_of or datetime.now(UTC)
    now = now.replace(tzinfo=UTC) if now.tzinfo is None else now.astimezone(UTC)
    limit_days = max_age_days if max_age_days is not None else release_new_max_age_days()
    return (now - moment) <= timedelta(days=limit_days)


def pick_latest_new_release(
    releases: list[dict[str, Any]],
    *,
    as_of: datetime | None = None,
    max_age_days: int | None = None,
) -> dict[str, Any] | None:
    """Pick latest new release."""

    for item in releases:
        if is_release_new(item.get("release_date"), as_of=as_of, max_age_days=max_age_days):
            return item
    return None
