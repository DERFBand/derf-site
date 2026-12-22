#!/usr/bin/env python3
"""Download MP4s listed in setlist.manifest.yaml via yt-dlp (requires .venv with yt-dlp)."""

from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

from build_concat import MANIFEST_NAME, load_manifest

SCRIPT_DIR = Path(__file__).resolve().parent
DEFAULT_YTDLP = SCRIPT_DIR / ".venv" / "bin" / "yt-dlp"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--manifest",
        type=Path,
        default=SCRIPT_DIR / MANIFEST_NAME,
    )
    parser.add_argument(
        "--yt-dlp",
        type=Path,
        default=DEFAULT_YTDLP,
        help="Path to yt-dlp binary (default: .venv/bin/yt-dlp in this folder)",
    )
    parser.add_argument(
        "--skip-existing",
        action="store_true",
        default=True,
        help="Skip when output file already exists (default: true)",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Re-download even if file exists",
    )
    args = parser.parse_args()

    ytdlp = args.yt_dlp
    if not ytdlp.is_file():
        print(f"yt-dlp not found: {ytdlp}", file=sys.stderr)
        print("Run: python3 -m venv .venv && .venv/bin/pip install yt-dlp", file=sys.stderr)
        return 1

    manifest_path = args.manifest.resolve()
    manifest_dir = manifest_path.parent
    data = load_manifest(manifest_path)
    songs = data["songs"]

    for idx, entry in enumerate(songs, start=1):
        url = entry.get("vk_url")
        rel_file = entry.get("file")
        song = entry.get("song", "?")
        if not url or not rel_file:
            print(f"#{idx}: skip (missing vk_url or file): {song}", file=sys.stderr)
            continue

        out_path = (manifest_dir / str(rel_file)).resolve()
        out_path.parent.mkdir(parents=True, exist_ok=True)
        if out_path.is_file() and args.skip_existing and not args.force:
            print(f"#{idx:02d} exists: {out_path.name}")
            continue

        template = str(out_path.with_suffix("")) + ".%(ext)s"
        cmd = [
            str(ytdlp),
            "-f",
            "bv*+ba/b",
            "--merge-output-format",
            "mp4",
            "-o",
            template,
            str(url),
        ]
        print(f"#{idx:02d} {song} ← {url}")
        result = subprocess.run(cmd, cwd=manifest_dir)
        if result.returncode != 0:
            print(f"Failed: {song}", file=sys.stderr)
            return result.returncode

    print("Done.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())