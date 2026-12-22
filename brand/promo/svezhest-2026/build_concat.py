#!/usr/bin/env python3
"""Build ffmpeg concat list and YouTube chapter timestamps from setlist.manifest.yaml."""

from __future__ import annotations

import argparse
import re
import subprocess
import sys
from pathlib import Path

MANIFEST_NAME = "setlist.manifest.yaml"

# Minimal YAML subset: comments, "key:", list items "  - key: value", bool/null strings.
_KEY_LINE = re.compile(r"^(\s*)([A-Za-z_][\w-]*)\s*:\s*(.*)$")
_LIST_ITEM = re.compile(r"^(\s*)-\s+(.*)$")


def _strip_inline_comment(value: str) -> str:
    in_single = in_double = False
    for i, ch in enumerate(value):
        if ch == '"' and not in_single:
            in_double = not in_double
        elif ch == "'" and not in_double:
            in_single = not in_single
        elif ch == "#" and not in_single and not in_double:
            return value[:i].rstrip()
    return value.rstrip()


def _parse_scalar(raw: str):
    raw = _strip_inline_comment(raw.strip())
    if not raw:
        return ""
    if raw in ("true", "True", "yes", "Yes"):
        return True
    if raw in ("false", "False", "no", "No"):
        return False
    if raw in ("null", "Null", "~"):
        return None
    if len(raw) >= 2 and raw[0] == raw[-1] and raw[0] in ("'", '"'):
        return raw[1:-1]
    return raw


def load_manifest(path: Path) -> dict:
    """Load the fixed manifest schema (show + songs list) without PyYAML."""
    text = path.read_text(encoding="utf-8")
    root: dict = {"show": {}, "songs": []}
    section: str | None = None
    current_song: dict | None = None

    for line in text.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue

        m_item = _LIST_ITEM.match(line)
        if m_item and section == "songs":
            current_song = {}
            root["songs"].append(current_song)
            rest = m_item.group(2).strip()
            if rest:
                km = _KEY_LINE.match("  " + rest)  # fake indent for key on same line as -
                if km:
                    current_song[km.group(2)] = _parse_scalar(km.group(3))
            continue

        m_key = _KEY_LINE.match(line)
        if not m_key:
            continue

        indent, key, value = m_key.groups()
        depth = len(indent)

        if depth == 0 and key == "show":
            section = "show"
            continue
        if depth == 0 and key == "songs":
            section = "songs"
            current_song = None
            continue

        if section == "show" and depth == 2 and not value:
            section = "show"
            continue
        if section == "show" and depth == 2:
            root["show"][key] = _parse_scalar(value)
            continue

        if section == "songs" and current_song is not None and depth >= 4:
            current_song[key] = _parse_scalar(value)
            continue

    if not root["songs"]:
        raise ValueError(f"No songs found in {path}")
    return root


def _duration_from_ffmpeg_stderr(media: Path) -> float:
    """Parse ``Duration: HH:MM:SS.xx`` from ``ffmpeg -i`` when ffprobe is unavailable."""
    proc = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", str(media)],
        capture_output=True,
        text=True,
    )
    combined = (proc.stderr or "") + (proc.stdout or "")
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+\.?\d*)", combined)
    if not m:
        raise SystemExit(f"could not read duration for {media}")
    hours, minutes, seconds = int(m.group(1)), int(m.group(2)), float(m.group(3))
    return hours * 3600 + minutes * 60 + seconds


def ffprobe_duration_seconds(media: Path) -> float:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(media),
    ]
    try:
        out = subprocess.check_output(cmd, text=True).strip()
        return float(out)
    except FileNotFoundError:
        return _duration_from_ffmpeg_stderr(media)
    except subprocess.CalledProcessError:
        return _duration_from_ffmpeg_stderr(media)


def ffmpeg_concat_escape(path: Path) -> str:
    """Path string for concat demuxer: file '...'"""
    resolved = path.resolve().as_posix()
    return resolved.replace("'", r"'\''")


def format_chapter_time(total_seconds: int) -> str:
    h, rem = divmod(total_seconds, 3600)
    m, s = divmod(rem, 60)
    if h:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m}:{s:02d}"


def format_hms(total_seconds: float) -> str:
    whole = int(round(total_seconds))
    h, rem = divmod(whole, 3600)
    m, s = divmod(rem, 60)
    if h:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m}:{s:02d}"


def resolve_media_path(manifest_dir: Path, file_field: str) -> Path:
    p = Path(file_field)
    if not p.is_absolute():
        p = manifest_dir / p
    return p


def write_concat_list(path: Path, media_paths: list[Path]) -> None:
    lines = [f"file '{ffmpeg_concat_escape(p)}'" for p in media_paths]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def write_youtube_chapters(path: Path, chapters: list[tuple[int, str]]) -> None:
    lines = [f"{format_chapter_time(start)} {title}" for start, title in chapters]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--manifest",
        type=Path,
        default=Path(__file__).resolve().parent / MANIFEST_NAME,
        help=f"Path to manifest (default: ./{MANIFEST_NAME})",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=None,
        help="Directory for concat-list.txt and youtube-chapters.txt (default: manifest dir)",
    )
    args = parser.parse_args()

    manifest_path = args.manifest.resolve()
    if not manifest_path.is_file():
        print(f"Manifest not found: {manifest_path}", file=sys.stderr)
        return 1

    manifest_dir = manifest_path.parent
    out_dir = (args.out_dir or manifest_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    data = load_manifest(manifest_path)
    songs = data["songs"]

    media_paths: list[Path] = []
    chapters: list[tuple[int, str]] = []
    cumulative = 0.0
    total = 0.0

    print(f"Manifest: {manifest_path}")
    print(f"Tracks: {len(songs)}\n")

    for idx, entry in enumerate(songs, start=1):
        if "file" not in entry or "song" not in entry:
            print(f"Song #{idx}: missing required 'file' or 'song'", file=sys.stderr)
            return 1
        media = resolve_media_path(manifest_dir, str(entry["file"]))
        if not media.is_file():
            print(f"Missing file: {media}", file=sys.stderr)
            return 1

        duration = ffprobe_duration_seconds(media)
        title = str(entry["song"]).strip()
        gap = entry.get("camera_gap_note", False)

        chapters.append((int(cumulative), title))
        cumulative += duration
        total += duration
        media_paths.append(media)

        flags = []
        if gap:
            flags.append("camera_gap_note")
        if entry.get("vk_url"):
            flags.append("vk")
        flag_s = f" [{', '.join(flags)}]" if flags else ""
        print(f"  {idx:02d}. {format_hms(duration)}  {title}{flag_s}")
        print(f"      {media}")

    concat_path = out_dir / "concat-list.txt"
    chapters_path = out_dir / "youtube-chapters.txt"
    write_concat_list(concat_path, media_paths)
    write_youtube_chapters(chapters_path, chapters)

    print(f"\nTotal duration: {format_hms(total)} ({total:.3f} s)")
    print(f"Wrote: {concat_path}")
    print(f"Wrote: {chapters_path}")

    full_out = out_dir / "DERF-svezhest-fest-2026-12-19-full.mp4"
    print(
        "\n--- ffmpeg (stream copy; same codecs/parameters on every file) ---\n"
        f"ffmpeg -f concat -safe 0 -i {concat_path.name} -c copy {full_out.name}\n"
        "\n--- ffmpeg (re-encode if codecs/size differ) ---\n"
        f"ffmpeg -f concat -safe 0 -i {concat_path.name} "
        f"-c:v libx264 -crf 18 -preset slow -c:a aac -b:a 192k {full_out.name}\n"
        "\nOptional loudnorm (single pass on the merged file, v1 not required):\n"
        f"ffmpeg -i {full_out.name} -af loudnorm=I=-16:TP=-1.5:LRA=11 "
        f"-c:v copy {full_out.stem}-loudnorm.mp4\n"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())