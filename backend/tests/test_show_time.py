from __future__ import annotations

from datetime import datetime

from app.show_time import SHOW_TIMEZONE, as_show_datetime, is_upcoming_show


def test_naive_start_is_saint_petersburg_wall_clock():
    start = as_show_datetime("2026-12-19T19:00:00")
    assert start == datetime(2026, 12, 19, 19, 0, tzinfo=SHOW_TIMEZONE)


def test_upcoming_uses_moscow_time_not_utc():
    now = datetime(2026, 12, 19, 20, 0, tzinfo=SHOW_TIMEZONE)
    assert is_upcoming_show("2026-12-19T19:00:00", now) is False
    assert is_upcoming_show("2026-12-19T21:00:00", now) is True


def test_unreadable_start_is_not_upcoming():
    now = datetime(2026, 12, 19, 12, 0, tzinfo=SHOW_TIMEZONE)
    assert is_upcoming_show(None, now) is False
    assert is_upcoming_show("not-a-date", now) is False
    assert is_upcoming_show("2026-12-19T19:00:00", "not-a-date") is False
