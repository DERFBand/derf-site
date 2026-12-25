"""Captions shape matching the accepted issue #96 manifest."""

from __future__ import annotations

import json
from pathlib import Path

from short_clips.captions import build_captions, write_captions
from short_clips.cli import main
from short_clips.manifest import load_clip_set

ISSUE_96_CAPTIONS = {
    "set": "issue-96-first",
    "clips": [
        {
            "file": "01-schmerz.mp4",
            "song": "Schmerz",
            "full_video": "https://vkvideo.ru/video-211531138_456239141",
            "title": "D.E.R.F. — Schmerz (live)",
            "description": (
                "D.E.R.F. — Schmerz, live at Ionoteka, 1 October 2025.\n"
                "Full video: https://vkvideo.ru/video-211531138_456239141\n"
                "https://derfband.com"
            ),
        },
        {
            "file": "02-vampir.mp4",
            "song": "Вампир",
            "full_video": "https://vkvideo.ru/video-211531138_456239128",
            "title": "D.E.R.F. — Вампир (live)",
            "description": (
                "D.E.R.F. — Вампир, live at Ionoteka, 1 October 2025.\n"
                "Full video: https://vkvideo.ru/video-211531138_456239128\n"
                "https://derfband.com"
            ),
        },
        {
            "file": "03-save-your-life.mp4",
            "song": "Save Your Life",
            "full_video": "https://vkvideo.ru/video-211531138_456239142",
            "title": "D.E.R.F. — Save Your Life (live)",
            "description": (
                "D.E.R.F. — Save Your Life, live at Jam Fest, Money Honey, 26 October 2025.\n"
                "Full video: https://vkvideo.ru/video-211531138_456239142\n"
                "https://derfband.com"
            ),
        },
        {
            "file": "04-you.mp4",
            "song": "You",
            "full_video": "https://vkvideo.ru/video-211531138_456239144",
            "title": "D.E.R.F. — You (live)",
            "description": (
                "D.E.R.F. — You, live at Jam Fest, Money Honey, 26 October 2025.\n"
                "Full video: https://vkvideo.ru/video-211531138_456239144\n"
                "https://derfband.com"
            ),
        },
    ],
}


def test_captions_match_issue_96_shape_and_omit_rejected_rows(example_manifest):
    captions = build_captions(load_clip_set(example_manifest))
    assert captions["set"] == ISSUE_96_CAPTIONS["set"]
    assert captions["clips"] == ISSUE_96_CAPTIONS["clips"]
    assert "https://derfband.com" in captions["clips"][0]["description"]
    assert all("rejected" not in clip["file"] for clip in captions["clips"])


def test_write_captions_creates_captions_json(example_manifest, tmp_path: Path):
    destination = tmp_path / "captions.json"
    write_captions(load_clip_set(example_manifest), destination)
    written = json.loads(destination.read_text(encoding="utf-8"))
    assert written["clips"][1]["song"] == "Вампир"
    assert written["set"] == "issue-96-first"


def test_captions_cli_writes_the_workspace_manifest(example_manifest, tmp_path: Path):
    exit_code = main(
        ["--root", str(tmp_path), "--manifest", str(example_manifest), "captions"]
    )
    assert exit_code == 0
    written = json.loads((tmp_path / "captions.json").read_text(encoding="utf-8"))
    assert [clip["file"] for clip in written["clips"]] == [
        "01-schmerz.mp4",
        "02-vampir.mp4",
        "03-save-your-life.mp4",
        "04-you.mp4",
    ]
