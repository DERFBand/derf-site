"""Locate ffmpeg and a Unicode overlay font, then run media commands."""

from __future__ import annotations

import os
import shutil
import subprocess
from pathlib import Path

FFMPEG_ENV = "SHORT_CLIPS_FFMPEG"
FONT_ENV = "SHORT_CLIPS_FONT"
FONT_CANDIDATES = (
    Path("/Library/Fonts/Arial Unicode.ttf"),
    Path("/System/Library/Fonts/Supplemental/Arial Unicode.ttf"),
    Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
    Path("/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"),
    Path("/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"),
)


class MediaError(RuntimeError):
    """Raised when ffmpeg, the overlay font, or a media command fails."""


def ffmpeg_executable() -> str:
    """Return the ffmpeg binary named by the environment or PATH.

    Returns:
        Absolute or PATH-resolved ffmpeg executable.

    Raises:
        MediaError: If ffmpeg cannot be found.
    """
    configured = os.environ.get(FFMPEG_ENV)
    if configured:
        path = Path(configured)
        if path.is_file():
            return str(path)
        raise MediaError(f"{FFMPEG_ENV} is not a file: {configured}")
    found = shutil.which("ffmpeg")
    if found:
        return found
    raise MediaError("ffmpeg is not installed; put it on PATH or set SHORT_CLIPS_FFMPEG")


def overlay_font() -> Path:
    """Return a TrueType font that can draw the band name and song title.

    Returns:
        Path to Arial Unicode or another installed Unicode font.

    Raises:
        MediaError: If no candidate font exists.
    """
    configured = os.environ.get(FONT_ENV)
    if configured:
        path = Path(configured)
        if path.is_file():
            return path
        raise MediaError(f"{FONT_ENV} is not a file: {configured}")
    for candidate in FONT_CANDIDATES:
        if candidate.is_file():
            return candidate
    raise MediaError("no overlay font found; set SHORT_CLIPS_FONT to a Unicode TTF")


def run_media(command: list[str]) -> str:
    """Run one ffmpeg or yt-dlp command and fail closed on a non-zero exit.

    Args:
        command: Argument vector, executable first.

    Returns:
        Captured standard output.

    Raises:
        MediaError: If the process exits non-zero.
    """
    completed = subprocess.run(command, capture_output=True, text=True)
    if completed.returncode != 0:
        detail = (completed.stderr or completed.stdout or "").strip()
        raise MediaError(detail or f"{command[0]} failed with exit {completed.returncode}")
    return completed.stdout
