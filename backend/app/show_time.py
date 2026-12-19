"""Compare concert start times in the band's Saint Petersburg timezone.

Seeded ``start_at`` values are naive wall-clock times in Europe/Moscow (UTC+3).
A naive value compared with ``datetime.utcnow()`` or with a visitor's local
clock can call the same concert upcoming on one surface and past on another.
"""

from __future__ import annotations

from datetime import datetime
from typing import Optional, Union
from zoneinfo import ZoneInfo

SHOW_TIMEZONE = ZoneInfo("Europe/Moscow")


def show_now() -> datetime:
    """Return the current instant as an aware datetime in Europe/Moscow."""
    return datetime.now(SHOW_TIMEZONE)


def as_show_datetime(value: Union[datetime, str, None]) -> Optional[datetime]:
    """Interpret a stored concert start as an aware Europe/Moscow datetime.

    Args:
        value: Naive ISO string, naive datetime, aware datetime, or missing.

    Returns:
        The same instant in Europe/Moscow, or ``None`` when ``value`` is empty
        or cannot be parsed.
    """
    if value is None or value == "":
        return None
    if isinstance(value, str):
        try:
            value = datetime.fromisoformat(value)
        except ValueError:
            return None
    if value.tzinfo is None:
        return value.replace(tzinfo=SHOW_TIMEZONE)
    return value.astimezone(SHOW_TIMEZONE)


def is_upcoming_show(start_at: Union[datetime, str, None], now: Optional[datetime] = None) -> bool:
    """Return whether the concert start is still at or after ``now``.

    Args:
        start_at: Stored concert start.
        now: Instant to compare against. Defaults to :func:`show_now`.

    Returns:
        ``True`` when the start can be parsed and is not before ``now``.
    """
    start = as_show_datetime(start_at)
    if start is None:
        return False
    current = as_show_datetime(now) if now is not None else show_now()
    if current is None:
        return False
    return start >= current
