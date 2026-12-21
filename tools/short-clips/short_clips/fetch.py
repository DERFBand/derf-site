"""Download clip-set sources with yt-dlp."""

from __future__ import annotations

import os
import shutil
from pathlib import Path

from short_clips.manifest import ClipSet
from short_clips.media import MediaError, run_media
from short_clips.workspace import Workspace

COOKIES_ENV = "SHORT_CLIPS_COOKIES"
YTDLP_ENV = "SHORT_CLIPS_YTDLP"


def ytdlp_executable() -> str:
    """Return the yt-dlp binary named by the environment or PATH.

    Returns:
        yt-dlp executable.

    Raises:
        MediaError: If yt-dlp cannot be found.
    """
    configured = os.environ.get(YTDLP_ENV)
    if configured:
        path = Path(configured)
        if path.is_file():
            return str(path)
        raise MediaError(f"{YTDLP_ENV} is not a file: {configured}")
    found = shutil.which("yt-dlp")
    if found:
        return found
    raise MediaError("yt-dlp is not installed; put it on PATH or set SHORT_CLIPS_YTDLP")


def cookies_arguments() -> list[str]:
    """Return yt-dlp cookie flags when ``SHORT_CLIPS_COOKIES`` names a file.

    Returns:
        ``["--cookies", path]`` or an empty list.

    Raises:
        MediaError: If the environment names a missing cookie file.
    """
    configured = os.environ.get(COOKIES_ENV)
    if not configured:
        return []
    path = Path(configured)
    if not path.is_file():
        raise MediaError(f"{COOKIES_ENV} is not a file: {configured}")
    return ["--cookies", str(path)]


def fetch_sources(clip_set: ClipSet, workspace: Workspace) -> list[Path]:
    """Download every active source that is not already in ``src/``.

    Args:
        clip_set: Validated recipe.
        workspace: Operator directories.

    Returns:
        Paths of the source files for the active clips.

    Raises:
        MediaError: If yt-dlp is missing or a download fails.
    """
    workspace.ensure_directories()
    downloaded: list[Path] = []
    seen: set[str] = set()
    ytdlp = ""
    cookie_args: list[str] = []
    for clip in clip_set.active_clips:
        destination = workspace.source_path(clip.source_stem)
        if clip.source_stem not in seen and not destination.is_file():
            if not ytdlp:
                ytdlp = ytdlp_executable()
                cookie_args = cookies_arguments()
            command = [
                ytdlp,
                "--no-playlist",
                "-f",
                "bv*+ba/b",
                "--merge-output-format",
                "mp4",
                "-o",
                str(workspace.src_dir / f"{clip.source_stem}.%(ext)s"),
                *cookie_args,
                clip.source_url,
            ]
            run_media(command)
            if not destination.is_file():
                raise MediaError(f"download did not write {destination}")
        seen.add(clip.source_stem)
        downloaded.append(destination)
    return downloaded
