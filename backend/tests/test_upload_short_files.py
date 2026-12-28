"""Platform file validation for upload-short."""

from __future__ import annotations

import pytest
from upload_short.errors import UploadError
from upload_short.files import require_instagram_reels_mp4, require_youtube_short_mp4


def _fake_mp4(path) -> None:
    path.write_bytes(b"\x00\x00\x00\x18ftypmp42" + b"\x00" * 32)


def test_youtube_short_refuses_horizontal(monkeypatch, tmp_path):
    video = tmp_path / "clip.mp4"
    _fake_mp4(video)
    monkeypatch.setattr(
        "upload_short.files._probe_video_geometry",
        lambda _p: (1920, 1080, 30.0),
    )
    with pytest.raises(UploadError, match="vertical"):
        require_youtube_short_mp4(video)


def test_instagram_requires_square_sibling(monkeypatch, tmp_path):
    vertical = tmp_path / "clip.mp4"
    _fake_mp4(vertical)
    with pytest.raises(UploadError, match="ig-square"):
        require_instagram_reels_mp4(vertical)


def test_instagram_accepts_square_file(monkeypatch, tmp_path):
    square = tmp_path / "clip-ig-square.mp4"
    _fake_mp4(square)
    monkeypatch.setattr(
        "upload_short.files._probe_video_geometry",
        lambda _p: (1080, 1080, 30.0),
    )
    assert require_instagram_reels_mp4(square) == square
