"""Golden render and preview from a tiny fixture, plus the ffmpeg command shape."""

from __future__ import annotations

import re
import subprocess
from datetime import date
from pathlib import Path

import pytest

from short_clips.cli import main
from short_clips.crop import parse_crop
from short_clips.manifest import Clip, load_clip_set
from short_clips.media import MediaError, ffmpeg_executable
from short_clips.preview import write_previews
from short_clips.render import overlay_filter, render_clips, render_command
from short_clips.workspace import Workspace


def _clip(**overrides) -> Clip:
    values = dict(
        source_url="https://vkvideo.ru/video-211531138_456239141",
        song="Schmerz",
        venue="Ionoteka",
        date=date(2025, 10, 1),
        crop=parse_crop("ionoteka_widescreen"),
        start_sec=0.2,
        duration_sec=1.0,
        file="01-schmerz.mp4",
        notes=None,
        skip=False,
        reject_reason=None,
    )
    values.update(overrides)
    return Clip(**values)


def test_render_command_keeps_issue_96_encode_and_crop(tmp_path: Path):
    clip = _clip()
    command = render_command(
        clip,
        tmp_path / "src.mp4",
        tmp_path / "out.mp4",
        tmp_path / "font.ttf",
        tmp_path / "band.txt",
        tmp_path / "song.txt",
        "ffmpeg",
    )
    joined = " ".join(command)
    assert "crop=608:1080:656:0,scale=1080:1920" in joined
    assert "-c:v libx264" in joined
    assert "-preset fast" in joined
    assert "-crf 20" in joined
    assert "-c:a aac" in joined
    assert "-b:a 160k" in joined
    assert "+faststart" in joined
    assert "-t 1.000" in joined


def test_overlay_filter_draws_band_name_and_song(tmp_path: Path):
    text = overlay_filter(
        _clip(song="Вампир"),
        tmp_path / "font.ttf",
        tmp_path / "band.txt",
        tmp_path / "song.txt",
    )
    assert "fontsize=64" in text
    assert "fontsize=52" in text
    assert "fontcolor=white" in text
    assert "bordercolor=black" in text


def test_golden_render_writes_a_vertical_mp4(tiny_source: Path, tmp_path: Path):
    workspace = Workspace(tmp_path / "work")
    workspace.ensure_directories()
    clip = _clip()
    workspace.source_path(clip.source_stem).write_bytes(tiny_source.read_bytes())
    clip_set = load_clip_set(_write_one_clip_manifest(tmp_path, clip))
    written = render_clips(clip_set, workspace)
    assert written[0].name == "01-schmerz.mp4"
    probe = subprocess.run(
        [ffmpeg_executable(), "-i", str(written[0])],
        capture_output=True,
        text=True,
    )
    assert "1080x1920" in probe.stderr
    duration = re.search(r"Duration: (\d+):(\d+):(\d+\.\d+)", probe.stderr)
    assert duration is not None
    seconds = (
        int(duration.group(1)) * 3600
        + int(duration.group(2)) * 60
        + float(duration.group(3))
    )
    assert 0.8 <= seconds <= 1.3


def test_preview_writes_start_and_mid_jpegs(tiny_source: Path, tmp_path: Path):
    workspace = Workspace(tmp_path / "work")
    workspace.ensure_directories()
    clip = _clip()
    workspace.source_path(clip.source_stem).write_bytes(tiny_source.read_bytes())
    clip_set = load_clip_set(_write_one_clip_manifest(tmp_path, clip))
    written = write_previews(clip_set, workspace)
    names = {path.name for path in written}
    assert names == {"01-schmerz.jpg", "01-schmerz-mid.jpg"}
    assert all(path.stat().st_size > 0 for path in written)


def test_pipeline_preview_render_captions_skips_rejected_rows(
    tiny_source: Path, tmp_path: Path
):
    workspace = Workspace(tmp_path / "work")
    workspace.ensure_directories()
    clip = _clip()
    workspace.source_path(clip.source_stem).write_bytes(tiny_source.read_bytes())
    manifest = tmp_path / "clip-set.yaml"
    manifest.write_text(
        _write_one_clip_manifest(tmp_path, clip).read_text(encoding="utf-8")
        + "\n".join(
            [
                "  - file: rejected-umf.mp4",
                "    source_url: https://vkvideo.ru/video-211531138_456239191",
                "    crop: stage_720",
                "    crop_x: 437",
                "    song: Time of Requital",
                "    venue: Underground Metal Fest",
                "    date: 2026-11-15",
                "    skip: true",
                "    reject_reason: unmixed live sound",
                "",
            ]
        ),
        encoding="utf-8",
    )
    args = ["--root", str(workspace.root), "--manifest", str(manifest)]
    assert main([*args, "preview"]) == 0
    assert main([*args, "render"]) == 0
    assert main([*args, "captions"]) == 0
    assert (workspace.frames_dir / "01-schmerz.jpg").is_file()
    assert (workspace.out_dir / "01-schmerz.mp4").is_file()
    assert not (workspace.out_dir / "rejected-umf.mp4").exists()
    captions = (workspace.captions_path).read_text(encoding="utf-8")
    assert "01-schmerz.mp4" in captions
    assert "rejected-umf.mp4" not in captions


def test_render_refuses_a_clip_without_start_sec(tmp_path: Path):
    with pytest.raises(MediaError, match="start_sec"):
        render_command(
            _clip(start_sec=None),
            tmp_path / "src.mp4",
            tmp_path / "out.mp4",
            tmp_path / "font.ttf",
            tmp_path / "band.txt",
            tmp_path / "song.txt",
            "ffmpeg",
        )


def _write_one_clip_manifest(tmp_path: Path, clip: Clip) -> Path:
    path = tmp_path / "clip-set.yaml"
    path.write_text(
        "\n".join(
            [
                "id: golden",
                "provenance: fixture",
                "clips:",
                f"  - file: {clip.file}",
                f"    source_url: {clip.source_url}",
                f"    start_sec: {clip.start_sec}",
                f"    duration_sec: {clip.duration_sec}",
                "    crop: ionoteka_widescreen",
                f"    song: {clip.song}",
                f"    venue: {clip.venue}",
                "    date: 2025-10-01",
            ]
        )
        + "\n",
        encoding="utf-8",
    )
    return path
