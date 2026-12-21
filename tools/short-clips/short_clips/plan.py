"""Draft a clip-set recipe from source URLs without downloading."""

from __future__ import annotations

import json
import sys
from typing import Iterable, TextIO

import yaml

from short_clips.fetch import cookies_arguments, ytdlp_executable
from short_clips.manifest import DEFAULT_DURATION_SEC, ManifestError, source_stem
from short_clips.media import MediaError, run_media


def read_source_urls(stream: TextIO) -> list[str]:
    """Return non-empty URL lines from ``stream``.

    Args:
        stream: Standard input or another text stream.

    Returns:
        Source URLs in the order they were read.
    """
    urls: list[str] = []
    for raw_line in stream:
        line = raw_line.strip()
        if line and not line.startswith("#"):
            urls.append(line)
    return urls


def playlist_urls(playlist_url: str) -> list[str]:
    """Return video page URLs from a VK or YouTube listing.

    Args:
        playlist_url: Channel, community, or playlist URL.

    Returns:
        Candidate source URLs. View counts stay on the listing; this command
        does not download media.

    Raises:
        ManifestError: If a listed URL is not a supported video.
        MediaError: If yt-dlp cannot list the playlist.
    """
    command = [
        ytdlp_executable(),
        "--flat-playlist",
        "--dump-json",
        *cookies_arguments(),
        playlist_url,
    ]
    listing = run_media(command)
    urls: list[str] = []
    for raw_line in listing.splitlines():
        if not raw_line.strip():
            continue
        try:
            row = json.loads(raw_line)
        except json.JSONDecodeError as exc:
            raise MediaError("playlist listing is not JSON") from exc
        url = row.get("webpage_url") or row.get("url")
        if not isinstance(url, str) or not url.strip():
            continue
        source_stem(url)
        urls.append(url.strip())
    return urls


def draft_manifest(urls: Iterable[str], set_id: str = "draft") -> dict:
    """Return a draft clip-set mapping for the given source URLs.

    Args:
        urls: VK or YouTube video URLs.
        set_id: Draft recipe id.

    Returns:
        Mapping ready to dump as YAML. ``start_sec`` is left empty for review.

    Raises:
        ManifestError: If a URL is not a supported video.
    """
    clips = []
    for url in urls:
        source_stem(url)
        clips.append(
            {
                "source_url": url,
                "start_sec": None,
                "duration_sec": DEFAULT_DURATION_SEC,
                "crop": "ionoteka_widescreen",
                "song": "",
                "venue": "",
                "date": "",
            }
        )
    if not clips:
        raise ManifestError("plan needs at least one source URL")
    return {
        "id": set_id,
        "provenance": "Draft from short-clips plan. Fill start_sec, crop, song, venue, and date before render.",
        "clips": clips,
    }


def dump_draft(manifest: dict, stream: TextIO | None = None) -> str:
    """Write the draft recipe as YAML.

    Args:
        manifest: Draft mapping from ``draft_manifest``.
        stream: Optional destination. Standard output is used when omitted.

    Returns:
        The YAML text.
    """
    text = yaml.safe_dump(manifest, allow_unicode=True, sort_keys=False)
    target = sys.stdout if stream is None else stream
    target.write(text)
    return text
