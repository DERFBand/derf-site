"""Render vertical MP4 clips with crop, scale, and title overlays."""

from __future__ import annotations

import tempfile
from pathlib import Path

from short_clips.crop import OUTPUT_HEIGHT, OUTPUT_WIDTH
from short_clips.manifest import Clip, ClipSet
from short_clips.media import MediaError, ffmpeg_executable, overlay_font, run_media
from short_clips.workspace import Workspace

BAND_FONT_SIZE = 64
SONG_FONT_SIZE = 52
BAND_OVERLAY_Y = 80
SONG_OVERLAY_Y = 160
OVERLAY_BORDER = 3
BAND_NAME = "D.E.R.F."
VIDEO_CODEC = "libx264"
VIDEO_PRESET = "fast"
VIDEO_CRF = "20"
AUDIO_CODEC = "aac"
AUDIO_BITRATE = "160k"


def overlay_filter(clip: Clip, font: Path, band_text: Path, song_text: Path) -> str:
    """Return the crop, scale, and drawtext filter chain for one clip.

    Args:
        clip: Clip whose crop box is already resolved.
        font: Unicode TrueType font.
        band_text: File holding the band name for drawtext.
        song_text: File holding the published song title for drawtext.

    Returns:
        An ffmpeg ``-vf`` chain that ends at 1080×1920.
    """
    band = _drawtext(font, band_text, BAND_FONT_SIZE, BAND_OVERLAY_Y)
    song = _drawtext(font, song_text, SONG_FONT_SIZE, SONG_OVERLAY_Y)
    return (
        f"crop={clip.crop.filter_value},scale={OUTPUT_WIDTH}:{OUTPUT_HEIGHT},"
        f"{band},{song}"
    )


def render_command(
    clip: Clip,
    source: Path,
    destination: Path,
    font: Path,
    band_text: Path,
    song_text: Path,
    ffmpeg: str,
) -> list[str]:
    """Return the ffmpeg argument vector that writes one vertical clip.

    Args:
        clip: Active clip with start and duration.
        source: Downloaded concert recording.
        destination: ``out/<file>`` path.
        font: Overlay font.
        band_text: Band-name text file.
        song_text: Song-title text file.
        ffmpeg: ffmpeg executable.

    Returns:
        Argument vector for ``run_media``.

    Raises:
        MediaError: If the clip has no start time.
    """
    if clip.start_sec is None:
        raise MediaError(f"{clip.file} has no start_sec")
    return [
        ffmpeg,
        "-y",
        "-ss",
        f"{clip.start_sec:.3f}",
        "-i",
        str(source),
        "-t",
        f"{clip.duration_sec:.3f}",
        "-vf",
        overlay_filter(clip, font, band_text, song_text),
        "-c:v",
        VIDEO_CODEC,
        "-preset",
        VIDEO_PRESET,
        "-crf",
        VIDEO_CRF,
        "-c:a",
        AUDIO_CODEC,
        "-b:a",
        AUDIO_BITRATE,
        "-movflags",
        "+faststart",
        str(destination),
    ]


def render_clips(clip_set: ClipSet, workspace: Workspace) -> list[Path]:
    """Write ``out/*.mp4`` for every active clip.

    Args:
        clip_set: Validated recipe.
        workspace: Operator directories with downloaded sources.

    Returns:
        Paths of the rendered MP4 files.

    Raises:
        MediaError: If a source is missing or ffmpeg fails.
    """
    workspace.ensure_directories()
    ffmpeg = ffmpeg_executable()
    font = overlay_font()
    written: list[Path] = []
    with tempfile.TemporaryDirectory(prefix="short-clips-overlay-") as overlay_dir:
        overlay_root = Path(overlay_dir)
        band_text = overlay_root / "band.txt"
        band_text.write_text(BAND_NAME, encoding="utf-8")
        for clip in clip_set.active_clips:
            source = workspace.source_path(clip.source_stem)
            if not source.is_file():
                raise MediaError(f"source not downloaded: {source}")
            song_text = overlay_root / f"{clip.slug}.txt"
            song_text.write_text(clip.song, encoding="utf-8")
            destination = workspace.out_dir / clip.file
            run_media(
                render_command(
                    clip, source, destination, font, band_text, song_text, ffmpeg
                )
            )
            written.append(destination)
    return written


def _drawtext(font: Path, text_file: Path, size: int, y: int) -> str:
    """Return one centred white drawtext filter with a black border."""
    return (
        f"drawtext=fontfile={_filter_path(font)}:textfile={_filter_path(text_file)}:"
        f"fontsize={size}:fontcolor=white:borderw={OVERLAY_BORDER}:"
        f"bordercolor=black:x=(w-text_w)/2:y={y}"
    )


def _filter_path(path: Path) -> str:
    """Return a drawtext path with characters that ffmpeg would treat as syntax escaped."""
    return str(path).replace("\\", "\\\\").replace(":", "\\:").replace("'", "\\'")
