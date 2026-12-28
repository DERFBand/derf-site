"""Ledger wave guards for duplicate short uploads (issue #232)."""

from __future__ import annotations

import json
from datetime import datetime
from zoneinfo import ZoneInfo

import pytest
from upload_short.errors import UploadError
from upload_short.wave_guards import (
    require_at_most_one_tiktok_anchor_per_day,
    require_single_platform_upload,
    require_single_youtube_upload,
)


def test_require_single_platform_upload_refuses_duplicate(tmp_path, monkeypatch):
    ledger = tmp_path / "ledger.jsonl"
    ledger.write_text(
        json.dumps(
            {"platform": "youtube", "clip_uid": "uid-1", "url": "https://youtu.test/a"}
        )
        + "\n",
        encoding="utf-8",
    )
    monkeypatch.setattr("upload_short.wave_guards.LEDGER", ledger)
    with pytest.raises(UploadError, match="youtube already has clip_uid"):
        require_single_platform_upload(clip_uid="uid-1", platform="youtube")


def test_require_single_youtube_upload_delegates(monkeypatch):
    calls: list[tuple[str, str]] = []

    def record(*, clip_uid: str, platform: str) -> None:
        calls.append((clip_uid, platform))

    monkeypatch.setattr("upload_short.wave_guards.require_single_platform_upload", record)
    require_single_youtube_upload(clip_uid="anchor")
    assert calls == [("anchor", "youtube")]


def test_tiktok_day_guard_refuses_second_anchor_today(tmp_path, monkeypatch):
    moscow = ZoneInfo("Europe/Moscow")
    today = datetime.now(moscow).strftime("%Y-%m-%dT12:00:00+03:00")
    ledger = tmp_path / "ledger.jsonl"
    ledger.write_text(
        json.dumps(
            {
                "platform": "tiktok",
                "clip_uid": "other",
                "url": "https://tiktok.test/1",
                "published_at": today,
            }
        )
        + "\n",
        encoding="utf-8",
    )
    monkeypatch.setattr("upload_short.wave_guards.LEDGER", ledger)
    with pytest.raises(UploadError, match="already published today"):
        require_at_most_one_tiktok_anchor_per_day()


def test_publish_live_applies_youtube_guard_with_clip_uid(tmp_path, monkeypatch):
    from upload_short.caption import Caption
    from upload_short.publish import upload_short

    ledger = tmp_path / "ledger.jsonl"
    ledger.write_text(
        json.dumps(
            {"platform": "youtube", "clip_uid": "uid-x", "url": "https://youtu.test/x"}
        )
        + "\n",
        encoding="utf-8",
    )
    monkeypatch.setattr("upload_short.wave_guards.LEDGER", ledger)
    monkeypatch.setattr(
        "upload_short.files._probe_video_geometry",
        lambda _p: (1080, 1920, 30.0),
    )
    video = tmp_path / "clip.mp4"
    video.write_bytes(b"\x00\x00\x00\x18ftypmp42" + b"\x00" * 32)
    caption = Caption(title="t", description="d", full_video="https://vk.com/v")
    with pytest.raises(UploadError, match="youtube already has"):
        upload_short("youtube", video, caption, clip_uid="uid-x")
