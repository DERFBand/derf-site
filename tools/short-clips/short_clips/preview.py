"""Write preview JPEGs at the in-point and the middle of each clip."""

from __future__ import annotations

from pathlib import Path

from short_clips.manifest import Clip, ClipSet
from short_clips.media import MediaError, ffmpeg_executable, run_media
from short_clips.workspace import Workspace


def preview_times(clip: Clip) -> tuple[float, float]:
    """Return the start and mid-clip timestamps for preview frames.

    Args:
        clip: Active clip with ``start_sec``.

    Returns:
        ``(start_sec, start_sec + duration_sec / 2)``.

    Raises:
        MediaError: If the clip has no start time.
    """
    if clip.start_sec is None:
        raise MediaError(f"{clip.file} has no start_sec")
    return clip.start_sec, clip.start_sec + clip.duration_sec / 2


def write_previews(clip_set: ClipSet, workspace: Workspace) -> list[Path]:
    """Write start and mid-clip JPEGs for every active clip.

    Args:
        clip_set: Validated recipe.
        workspace: Operator directories with downloaded sources.

    Returns:
        Paths of the written JPEG files.

    Raises:
        MediaError: If a source is missing or ffmpeg fails.
    """
    workspace.ensure_directories()
    ffmpeg = ffmpeg_executable()
    written: list[Path] = []
    for clip in clip_set.active_clips:
        source = workspace.source_path(clip.source_stem)
        if not source.is_file():
            raise MediaError(f"source not downloaded: {source}")
        start_sec, mid_sec = preview_times(clip)
        frames = (
            (workspace.frames_dir / f"{clip.slug}.jpg", start_sec),
            (workspace.frames_dir / f"{clip.slug}-mid.jpg", mid_sec),
        )
        for destination, timestamp in frames:
            run_media(
                [
                    ffmpeg,
                    "-y",
                    "-ss",
                    f"{timestamp:.3f}",
                    "-i",
                    str(source),
                    "-frames:v",
                    "1",
                    str(destination),
                ]
            )
            written.append(destination)
    return written
