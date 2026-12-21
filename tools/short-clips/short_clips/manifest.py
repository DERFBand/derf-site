"""Load and validate a clip-set.yaml recipe."""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, datetime
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import yaml

from short_clips.crop import CropBox, parse_crop

DEFAULT_DURATION_SEC = 35.0
ALLOWED_HOSTS = frozenset(
    {
        "vk.com",
        "vk.ru",
        "vkvideo.ru",
        "m.vk.com",
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "youtu.be",
        "www.youtu.be",
    }
)
VK_VIDEO_ID = re.compile(r"(-?\d+_\d+)")
YOUTUBE_VIDEO_ID = re.compile(
    r"(?:youtu\.be/|youtube\.com/(?:watch\?v=|shorts/|embed/|live/))([\w-]{11})"
)
SLUG_CHARS = re.compile(r"[^\w]+", re.UNICODE)


class ManifestError(ValueError):
    """Raised when a clip-set recipe cannot be used."""


@dataclass(frozen=True)
class Clip:
    """One planned vertical clip."""

    source_url: str
    song: str
    venue: str
    date: date
    crop: CropBox
    start_sec: float | None
    duration_sec: float
    file: str
    notes: str | None
    skip: bool
    reject_reason: str | None

    @property
    def is_skipped(self) -> bool:
        """Return whether fetch, preview, render, and captions must leave this row out."""
        return self.skip or bool(self.reject_reason)

    @property
    def slug(self) -> str:
        """Return the output stem taken from ``file``."""
        return Path(self.file).stem

    @property
    def source_stem(self) -> str:
        """Return the download filename stem for ``source_url``."""
        return source_stem(self.source_url)


@dataclass(frozen=True)
class ClipSet:
    """A named batch of clips and its provenance."""

    id: str
    provenance: str
    clips: tuple[Clip, ...]

    @property
    def active_clips(self) -> tuple[Clip, ...]:
        """Return the clips that fetch, preview, render, and captions keep."""
        return tuple(clip for clip in self.clips if not clip.is_skipped)


def load_clip_set(path: Path) -> ClipSet:
    """Read ``path`` and return a validated clip set.

    Args:
        path: YAML recipe written as ``clip-set.yaml``.

    Returns:
        The parsed clip set.

    Raises:
        ManifestError: If the file is missing or a required field is invalid.
    """
    if not path.is_file():
        raise ManifestError(f"manifest not found: {path}")
    try:
        raw = yaml.safe_load(path.read_text(encoding="utf-8"))
    except yaml.YAMLError as exc:
        raise ManifestError(f"manifest is not valid YAML: {path}") from exc
    return parse_clip_set(raw)


def parse_clip_set(raw: object) -> ClipSet:
    """Return a clip set from a loaded YAML document.

    Args:
        raw: Mapping with set-level ``id`` and a ``clips`` list.

    Returns:
        The parsed clip set.

    Raises:
        ManifestError: If a required field is missing or invalid.
    """
    if not isinstance(raw, dict):
        raise ManifestError("manifest must be a mapping")
    set_id = _require_text(raw, "id")
    provenance = str(raw.get("provenance") or "").strip()
    rows = raw.get("clips")
    if not isinstance(rows, list) or not rows:
        raise ManifestError("manifest needs a non-empty clips list")
    clips = tuple(_parse_clip(row, index) for index, row in enumerate(rows, start=1))
    files = [clip.file for clip in clips]
    if len(files) != len(set(files)):
        raise ManifestError("clip file names must be unique")
    return ClipSet(set_id, provenance, clips)


def source_stem(source_url: str) -> str:
    """Return a stable download stem for a VK or YouTube URL.

    Args:
        source_url: Public video URL.

    Returns:
        Filename stem without a suffix.

    Raises:
        ManifestError: If the URL is not a supported VK or YouTube video.
    """
    parsed = urlparse(source_url)
    host = (parsed.hostname or "").lower()
    if host not in ALLOWED_HOSTS:
        raise ManifestError(f"unsupported source host: {source_url}")
    youtube = YOUTUBE_VIDEO_ID.search(source_url)
    if youtube:
        return youtube.group(1)
    vk_video = VK_VIDEO_ID.search(parsed.path) or VK_VIDEO_ID.search(source_url)
    if vk_video:
        return vk_video.group(1)
    raise ManifestError(f"cannot read a video id from {source_url}")


def clip_file_name(index: int, song: str, explicit: object = None) -> str:
    """Return the output MP4 name for one clip.

    Args:
        index: One-based position in the clip set.
        song: Published song title.
        explicit: Optional ``file`` value from the recipe.

    Returns:
        A filename ending in ``.mp4``.
    """
    if isinstance(explicit, str) and explicit.strip():
        name = Path(explicit.strip()).name
        return name if name.endswith(".mp4") else f"{name}.mp4"
    slug = SLUG_CHARS.sub("-", song).strip("-").lower() or f"clip-{index:02d}"
    return f"{index:02d}-{slug}.mp4"


def _parse_clip(raw: object, index: int) -> Clip:
    """Return one clip from a recipe row."""
    if not isinstance(raw, dict):
        raise ManifestError(f"clip {index} must be a mapping")
    source_url = _require_text(raw, "source_url", index)
    source_stem(source_url)
    song = _require_text(raw, "song", index)
    venue = _require_text(raw, "venue", index)
    clip_date = _parse_date(raw.get("date"), index)
    try:
        crop = parse_crop(raw.get("crop"), raw.get("crop_x"))
    except (TypeError, ValueError) as exc:
        raise ManifestError(f"clip {index}: {exc}") from exc
    skip = bool(raw.get("skip"))
    reject_reason = _optional_text(raw.get("reject_reason"))
    start_sec = _optional_float(raw.get("start_sec"), "start_sec", index)
    duration_sec = _optional_float(raw.get("duration_sec"), "duration_sec", index)
    if duration_sec is None:
        duration_sec = DEFAULT_DURATION_SEC
    if duration_sec <= 0:
        raise ManifestError(f"clip {index}: duration_sec must be positive")
    if start_sec is not None and start_sec < 0:
        raise ManifestError(f"clip {index}: start_sec must be zero or positive")
    return Clip(
        source_url=source_url,
        song=song,
        venue=venue,
        date=clip_date,
        crop=crop,
        start_sec=start_sec,
        duration_sec=duration_sec,
        file=clip_file_name(index, song, raw.get("file")),
        notes=_optional_text(raw.get("notes")),
        skip=skip,
        reject_reason=reject_reason,
    )


def _require_text(raw: dict[str, Any], field: str, index: int | None = None) -> str:
    """Return a non-empty string field."""
    value = raw.get(field)
    if not isinstance(value, str) or not value.strip():
        where = f"clip {index}: " if index is not None else ""
        raise ManifestError(f"{where}{field} is required")
    return value.strip()


def _optional_text(value: object) -> str | None:
    """Return a stripped string or None."""
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def _optional_float(value: object, field: str, index: int) -> float | None:
    """Return a float field or None when the recipe omits it."""
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError) as exc:
        raise ManifestError(f"clip {index}: {field} must be a number") from exc


def _parse_date(value: object, index: int) -> date:
    """Return a calendar date from an ISO string or a date value."""
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if isinstance(value, str) and value.strip():
        try:
            return date.fromisoformat(value.strip())
        except ValueError as exc:
            raise ManifestError(f"clip {index}: date must be YYYY-MM-DD") from exc
    raise ManifestError(f"clip {index}: date is required")
