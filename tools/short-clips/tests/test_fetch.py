"""Fetch downloads missing sources and reuses a file that is already present."""

from __future__ import annotations

from pathlib import Path

from short_clips.fetch import fetch_sources
from short_clips.manifest import load_clip_set
from short_clips.workspace import Workspace


def test_fetch_invokes_yt_dlp_for_a_missing_source(example_manifest, tmp_path: Path, monkeypatch):
    clip_set = load_clip_set(example_manifest)
    workspace = Workspace(tmp_path)
    commands: list[list[str]] = []

    def fake_run(command: list[str]) -> str:
        commands.append(command)
        destination = workspace.source_path(clip_set.active_clips[0].source_stem)
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(b"fake")
        for clip in clip_set.active_clips[1:]:
            workspace.source_path(clip.source_stem).write_bytes(b"fake")
        return ""

    monkeypatch.setenv("SHORT_CLIPS_YTDLP", str(_fake_ytdlp(tmp_path)))
    monkeypatch.setattr("short_clips.fetch.run_media", fake_run)
    written = fetch_sources(clip_set, workspace)
    assert written[0].name == "-211531138_456239141.mp4"
    assert commands
    assert commands[0][-1] == clip_set.active_clips[0].source_url
    assert "--cookies" not in commands[0]


def test_fetch_skips_download_when_the_source_file_exists(
    example_manifest, tmp_path: Path, monkeypatch
):
    clip_set = load_clip_set(example_manifest)
    workspace = Workspace(tmp_path)
    workspace.ensure_directories()
    for clip in clip_set.active_clips:
        workspace.source_path(clip.source_stem).write_bytes(b"cached")

    def fail_run(command: list[str]) -> str:
        raise AssertionError(f"unexpected download: {command}")

    monkeypatch.setattr("short_clips.fetch.run_media", fail_run)
    written = fetch_sources(clip_set, workspace)
    assert all(path.read_bytes() == b"cached" for path in written)


def test_fetch_passes_the_cookie_file_when_the_environment_names_one(
    example_manifest, tmp_path: Path, monkeypatch
):
    clip_set = load_clip_set(example_manifest)
    workspace = Workspace(tmp_path)
    cookies = tmp_path / "vk-cookies.txt"
    cookies.write_text("# Netscape HTTP Cookie File\n", encoding="utf-8")
    commands: list[list[str]] = []

    def fake_run(command: list[str]) -> str:
        commands.append(command)
        for clip in clip_set.active_clips:
            path = workspace.source_path(clip.source_stem)
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"fake")
        return ""

    monkeypatch.setenv("SHORT_CLIPS_COOKIES", str(cookies))
    monkeypatch.setenv("SHORT_CLIPS_YTDLP", str(_fake_ytdlp(tmp_path)))
    monkeypatch.setattr("short_clips.fetch.run_media", fake_run)
    fetch_sources(clip_set, workspace)
    assert commands[0][commands[0].index("--cookies") + 1] == str(cookies)


def _fake_ytdlp(tmp_path: Path) -> Path:
    """Return a placeholder executable path so fetch does not need a real yt-dlp."""
    path = tmp_path / "yt-dlp"
    path.write_text("#!/bin/sh\n", encoding="utf-8")
    path.chmod(0o755)
    return path
