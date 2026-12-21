"""Build the publisher captions manifest from a clip set."""

from __future__ import annotations

import json
from pathlib import Path

from short_clips.manifest import Clip, ClipSet

SITE_URL = "https://derfband.com"
PUBLIC_NAME = "D.E.R.F."
MONTHS = (
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
)


def format_british_date(clip: Clip) -> str:
    """Return the clip date as ``1 October 2025``.

    Args:
        clip: Clip whose ``date`` is already a calendar day.

    Returns:
        British English day, month name, and year.
    """
    return f"{clip.date.day} {MONTHS[clip.date.month - 1]} {clip.date.year}"


def clip_title(clip: Clip) -> str:
    """Return the Shorts title for one clip.

    Args:
        clip: Clip whose published song title is kept as stored.

    Returns:
        ``D.E.R.F. — <song> (live)``.
    """
    return f"{PUBLIC_NAME} — {clip.song} (live)"


def clip_description(clip: Clip) -> str:
    """Return the Shorts description for one clip.

    Args:
        clip: Clip with venue, date, and full-video URL.

    Returns:
        Three-line description with the full video and the band site.
    """
    return (
        f"{PUBLIC_NAME} — {clip.song}, live at {clip.venue}, {format_british_date(clip)}.\n"
        f"Full video: {clip.source_url}\n"
        f"{SITE_URL}"
    )


def build_captions(clip_set: ClipSet) -> dict:
    """Return the captions document for the active clips.

    Args:
        clip_set: Validated recipe.

    Returns:
        Mapping with ``set``, ``source``, and ``clips`` in the issue #96 shape.
    """
    return {
        "set": clip_set.id,
        "source": clip_set.provenance,
        "clips": [
            {
                "file": clip.file,
                "song": clip.song,
                "full_video": clip.source_url,
                "title": clip_title(clip),
                "description": clip_description(clip),
            }
            for clip in clip_set.active_clips
        ],
    }


def write_captions(clip_set: ClipSet, path: Path) -> Path:
    """Write ``captions.json`` for ``clip_set`` to ``path``.

    Args:
        clip_set: Validated recipe.
        path: Destination file, usually ``<root>/captions.json``.

    Returns:
        The written path.
    """
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(build_captions(clip_set), ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return path
