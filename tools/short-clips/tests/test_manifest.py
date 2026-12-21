"""Manifest validation for clip-set.yaml."""

from __future__ import annotations

from pathlib import Path

import pytest
import yaml

from short_clips.crop import IONOTEKA_WIDESCREEN_BOX, parse_crop
from short_clips.manifest import ManifestError, load_clip_set, parse_clip_set, source_stem


def test_issue_96_example_keeps_four_active_clips_and_one_rejected_row(example_manifest):
    clip_set = load_clip_set(example_manifest)
    assert clip_set.id == "issue-96-first"
    assert [clip.file for clip in clip_set.active_clips] == [
        "01-schmerz.mp4",
        "02-vampir.mp4",
        "03-save-your-life.mp4",
        "04-you.mp4",
    ]
    skipped = [clip for clip in clip_set.clips if clip.is_skipped]
    assert len(skipped) == 1
    assert skipped[0].reject_reason == "unmixed live sound"
    assert clip_set.clips[0].crop == IONOTEKA_WIDESCREEN_BOX
    assert clip_set.clips[0].start_sec == 66
    assert clip_set.clips[2].start_sec == 665


def test_stage_720_preset_uses_crop_x():
    box = parse_crop("stage_720", 437)
    assert box.filter_value == "405:720:437:0"


def test_explicit_crop_box_is_accepted():
    box = parse_crop("crop=608:1080:656:0")
    assert box == IONOTEKA_WIDESCREEN_BOX


@pytest.mark.parametrize(
    "url, stem",
    [
        ("https://vkvideo.ru/video-211531138_456239141", "-211531138_456239141"),
        ("https://www.youtube.com/watch?v=lLxjmOW54KY", "lLxjmOW54KY"),
        ("https://youtu.be/lLxjmOW54KY", "lLxjmOW54KY"),
    ],
)
def test_source_stem_reads_vk_and_youtube_ids(url, stem):
    assert source_stem(url) == stem


def test_missing_song_is_refused(tmp_path: Path):
    path = tmp_path / "clip-set.yaml"
    path.write_text(
        yaml.safe_dump(
            {
                "id": "broken",
                "clips": [
                    {
                        "source_url": "https://vkvideo.ru/video-211531138_456239141",
                        "start_sec": 1,
                        "crop": "ionoteka_widescreen",
                        "venue": "Ionoteka",
                        "date": "2025-10-01",
                    }
                ],
            }
        ),
        encoding="utf-8",
    )
    with pytest.raises(ManifestError, match="song is required"):
        load_clip_set(path)


def test_unknown_host_is_refused():
    with pytest.raises(ManifestError, match="unsupported source host"):
        source_stem("https://example.com/video")


def test_stage_720_without_crop_x_is_refused():
    with pytest.raises(ValueError, match="crop_x"):
        parse_crop("stage_720")


def test_duplicate_file_names_are_refused():
    row = {
        "file": "same.mp4",
        "source_url": "https://vkvideo.ru/video-211531138_456239141",
        "start_sec": 1,
        "crop": "ionoteka_widescreen",
        "song": "Schmerz",
        "venue": "Ionoteka",
        "date": "2025-10-01",
    }
    with pytest.raises(ManifestError, match="unique"):
        parse_clip_set({"id": "dup", "clips": [row, dict(row)]})
