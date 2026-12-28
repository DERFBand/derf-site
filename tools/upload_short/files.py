"""Local clip and cover files accepted by the upload clients."""

from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path

from upload_short.errors import UploadError

MAX_YOUTUBE_SHORT_SEC = 60

VIDEO_SUFFIXES = frozenset({".mp4"})
COVER_SUFFIXES = frozenset({".jpg", ".jpeg", ".png"})


def require_video_file(path: str | Path) -> Path:
    """Return an existing MP4 path.

    Args:
        path: Local video file.

    Returns:
        The resolved path.

    Raises:
        UploadError: The file is missing or is not an MP4.
    """
    video = Path(path)
    if not video.is_file():
        raise UploadError(f"video file is missing: {path}")
    if video.suffix.lower() not in VIDEO_SUFFIXES:
        raise UploadError("video file must be an MP4")
    return video


def require_cover_file(path: str | Path) -> Path:
    """Return an existing JPEG or PNG cover path.

    Args:
        path: Local cover image.

    Returns:
        The resolved path.

    Raises:
        UploadError: The file is missing or is not a JPEG or PNG.
    """
    cover = Path(path)
    if not cover.is_file():
        raise UploadError(f"cover file is missing: {path}")
    if cover.suffix.lower() not in COVER_SUFFIXES:
        raise UploadError("cover file must be a JPEG or PNG")
    return cover


def is_public_url(value: str) -> bool:
    """Return whether ``value`` is an HTTP or HTTPS URL."""
    return value.startswith("https://") or value.startswith("http://")


def instagram_square_sibling(vertical_path: Path) -> Path:
    """Return ``*-ig-square.mp4`` next to the vertical wave file when it exists."""
    vertical = require_video_file(vertical_path)
    return vertical.parent / f"{vertical.stem}-ig-square.mp4"


def require_instagram_reels_mp4(path: Path) -> Path:
    """Return the 1:1 Reels file for Instagram (never the bare 9:16 vertical).

    Args:
        path: Vertical ``out/*.mp4`` from ``captions.json`` or an existing square path.

    Returns:
        The square MP4 when present and 1080×1080.

    Raises:
        UploadError: Square sibling missing or wrong geometry.
    """
    video = require_video_file(path)
    name = video.name.lower()
    if "-ig-square" in name:
        candidate = video
    else:
        candidate = instagram_square_sibling(video)
        if not candidate.is_file():
            raise UploadError(
                f"Instagram requires {video.stem}-ig-square.mp4 beside {video.name}. "
                "Re-run render-set; do not upload vertical 9:16 to Reels."
            )
    width, height, _duration = _probe_video_geometry(candidate)
    if width != height:
        raise UploadError(
            f"Instagram Reels file must be square 1:1 (got {width}x{height} for {candidate.name})"
        )
    if width < 720 or height < 720:
        raise UploadError(f"Instagram Reels needs at least 720×720 (got {width}x{height})")
    return candidate


def require_youtube_short_mp4(path: Path) -> Path:
    """Refuse horizontal, square, or long files — YouTube wave uploads one vertical Short only.

    Args:
        path: Rendered MP4 under ``out/``.

    Returns:
        The same path when it is a vertical short candidate.

    Raises:
        UploadError: Wrong aspect, duration, or a non-short sibling name.
    """
    video = require_video_file(path)
    name = video.name.lower()
    if "-ig-square" in name or "listen" in name:
        raise UploadError(
            f"YouTube accepts only the vertical short MP4, not {video.name}. "
            "Do not upload square or horizontal listen files to YouTube."
        )
    width, height, duration_sec = _probe_video_geometry(video)
    if height <= width:
        raise UploadError(
            f"YouTube short must be vertical 9:16 (got {width}x{height}); "
            "upload the vertical ``out/*-date.mp4`` file once via API only."
        )
    if duration_sec > MAX_YOUTUBE_SHORT_SEC + 1:
        raise UploadError(f"YouTube short must be at most {MAX_YOUTUBE_SHORT_SEC}s (got {duration_sec:.1f}s)")
    return video


def _ffprobe_executable() -> str | None:
    found = shutil.which("ffprobe")
    if found:
        return found
    try:
        import imageio_ffmpeg

        ffmpeg = Path(imageio_ffmpeg.get_ffmpeg_exe())
        candidate = ffmpeg.parent / ffmpeg.name.replace("ffmpeg", "ffprobe")
        if candidate.is_file():
            return str(candidate)
    except ImportError:
        pass
    return None


def _ffmpeg_probe_geometry(video: Path) -> tuple[int, int, float]:
    """Parse width, height, and duration from ``ffmpeg -i`` when ffprobe is absent."""
    try:
        import imageio_ffmpeg

        ffmpeg_bin = imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        ffmpeg_bin = shutil.which("ffmpeg") or "ffmpeg"
    completed = subprocess.run(
        [ffmpeg_bin, "-hide_banner", "-i", str(video)],
        capture_output=True,
        text=True,
        check=False,
    )
    text = completed.stderr or ""
    match = re.search(r"Stream #\d+:\d+.* Video:.* (\d+)x(\d+)", text)
    duration_match = re.search(r"Duration: (\d+):(\d+):([\d.]+)", text)
    if not match:
        raise UploadError("could not read video dimensions from ffmpeg")
    width, height = int(match.group(1)), int(match.group(2))
    duration_sec = 0.0
    if duration_match:
        hours, minutes, seconds = duration_match.groups()
        duration_sec = int(hours) * 3600 + int(minutes) * 60 + float(seconds)
    return width, height, duration_sec


def _probe_video_geometry(video: Path) -> tuple[int, int, float]:
    """Return width, height, and duration via ffprobe when available."""
    probe = _ffprobe_executable()
    if probe:
        try:
            completed = subprocess.run(
                [
                    probe,
                    "-v",
                    "error",
                    "-select_streams",
                    "v:0",
                    "-show_entries",
                    "stream=width,height",
                    "-show_entries",
                    "format=duration",
                    "-of",
                    "json",
                    str(video),
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            if completed.returncode == 0:
                payload = json.loads(completed.stdout or "{}")
                streams = payload.get("streams") or []
                fmt = payload.get("format") or {}
                if streams:
                    width = int(streams[0].get("width") or 0)
                    height = int(streams[0].get("height") or 0)
                    duration_sec = float(fmt.get("duration") or 0)
                    if width and height:
                        return width, height, duration_sec
        except (OSError, json.JSONDecodeError, TypeError, ValueError):
            pass
    return _ffmpeg_probe_geometry(video)