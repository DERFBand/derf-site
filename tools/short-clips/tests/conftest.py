"""Shared paths and a tiny concert-like fixture for short-clip tests."""

from __future__ import annotations

import subprocess
from pathlib import Path

import pytest

PACKAGE_ROOT = Path(__file__).resolve().parents[1]
EXAMPLE_MANIFEST = PACKAGE_ROOT / "examples" / "issue-96.clip-set.yaml"


@pytest.fixture
def example_manifest() -> Path:
    """Return the committed issue #96 recipe."""
    return EXAMPLE_MANIFEST


@pytest.fixture
def tiny_source(tmp_path: Path) -> Path:
    """Write a two-second 1920×1080 fixture with a sine tone."""
    from short_clips.media import ffmpeg_executable

    destination = tmp_path / "source.mp4"
    subprocess.run(
        [
            ffmpeg_executable(),
            "-y",
            "-f",
            "lavfi",
            "-i",
            "testsrc=size=1920x1080:rate=25:duration=2",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=440:duration=2",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-shortest",
            str(destination),
        ],
        check=True,
        capture_output=True,
    )
    return destination
