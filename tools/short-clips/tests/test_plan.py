"""Draft planning writes a recipe and does not download."""

from __future__ import annotations

from io import StringIO

import pytest
import yaml

from short_clips.cli import main
from short_clips.manifest import ManifestError
from short_clips.plan import draft_manifest, playlist_urls, read_source_urls


def test_plan_reads_urls_from_stdin_and_leaves_start_sec_empty():
    urls = read_source_urls(
        StringIO("https://vkvideo.ru/video-211531138_456239141\n\n# skip\n")
    )
    draft = draft_manifest(urls, "draft-set")
    assert draft["id"] == "draft-set"
    assert draft["clips"][0]["source_url"].endswith("456239141")
    assert draft["clips"][0]["start_sec"] is None
    assert draft["clips"][0]["duration_sec"] == 35


def test_plan_cli_writes_yaml_and_creates_no_src(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(
        "sys.stdin",
        StringIO("https://vkvideo.ru/video-211531138_456239141\n"),
    )
    exit_code = main(["--root", str(tmp_path), "plan", "--id", "from-cli"])
    assert exit_code == 0
    draft = yaml.safe_load(capsys.readouterr().out)
    assert draft["id"] == "from-cli"
    assert not (tmp_path / "src").exists()


def test_plan_refuses_an_unsupported_host():
    with pytest.raises(ManifestError, match="unsupported source host"):
        draft_manifest(["https://example.com/show"])


def test_playlist_urls_reads_webpage_url_from_yt_dlp_json(monkeypatch, tmp_path):
    ytdlp = tmp_path / "yt-dlp"
    ytdlp.write_text("#!/bin/sh\n", encoding="utf-8")
    ytdlp.chmod(0o755)
    monkeypatch.setenv("SHORT_CLIPS_YTDLP", str(ytdlp))
    monkeypatch.setattr(
        "short_clips.plan.run_media",
        lambda command: (
            '{"webpage_url":"https://vkvideo.ru/video-211531138_456239141"}\n'
            '{"url":"https://www.youtube.com/watch?v=lLxjmOW54KY"}\n'
        ),
    )
    assert playlist_urls("https://vkvideo.ru/@derfmusic/all") == [
        "https://vkvideo.ru/video-211531138_456239141",
        "https://www.youtube.com/watch?v=lLxjmOW54KY",
    ]
