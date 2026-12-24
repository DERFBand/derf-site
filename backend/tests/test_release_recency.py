from __future__ import annotations

from datetime import datetime, timezone

import pytest

from app.release_recency import is_release_new, pick_latest_new_release, release_new_max_age_days


def test_release_new_max_age_days_reads_catalog_default():
    assert release_new_max_age_days() >= 1


@pytest.mark.parametrize(
    ("release_date", "as_of", "max_age_days", "expected"),
    [
        ("2025-08-15T00:00:00", datetime(2026, 8, 14, tzinfo=timezone.utc), 365, True),
        ("2025-08-15T00:00:00", datetime(2026, 8, 16, tzinfo=timezone.utc), 365, False),
        ("2025-08-15T00:00:00Z", datetime(2026, 12, 25, tzinfo=timezone.utc), 365, False),
        (None, datetime(2026, 12, 25, tzinfo=timezone.utc), 365, False),
        ("not-a-date", datetime(2026, 12, 25, tzinfo=timezone.utc), 365, False),
    ],
)
def test_is_release_new(release_date, as_of, max_age_days, expected):
    assert is_release_new(release_date, as_of=as_of, max_age_days=max_age_days) is expected


def test_pick_latest_new_release_returns_first_qualifying_row():
    releases = [
        {"slug": "old", "release_date": "2020-01-01T00:00:00"},
        {"slug": "fresh", "release_date": "2026-06-01T00:00:00"},
        {"slug": "newer-but-stale", "release_date": "2024-01-01T00:00:00"},
    ]
    as_of = datetime(2026, 12, 25, tzinfo=timezone.utc)
    picked = pick_latest_new_release(releases, as_of=as_of, max_age_days=365)
    assert picked is not None
    assert picked["slug"] == "fresh"


def test_pick_latest_new_release_returns_none_when_all_stale():
    releases = [
        {"slug": "UXd3W", "release_date": "2025-08-15T00:00:00"},
        {"slug": "SJMpv", "release_date": "2024-02-02T00:00:00"},
    ]
    as_of = datetime(2026, 12, 25, tzinfo=timezone.utc)
    assert pick_latest_new_release(releases, as_of=as_of, max_age_days=365) is None