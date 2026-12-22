#!/usr/bin/env bash
# JPEG thumbs for site gallery from local MP4s (needs ffmpeg in PATH).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$ROOT/../../.." && pwd)"
OUT="$REPO/frontend/public/assets/gallery/videos"

if ! command -v ffmpeg >/dev/null; then
  echo "ffmpeg not found — install (e.g. imageio-ffmpeg in .venv) and re-run." >&2
  exit 1
fi

export SVEZHEST_THUMB_OUT="$OUT"
cd "$ROOT"
python3 <<'PY'
import os, re, subprocess
from pathlib import Path
from build_concat import load_manifest

manifest = Path("setlist.manifest.yaml")
out_dir = Path(os.environ["SVEZHEST_THUMB_OUT"])
data = load_manifest(manifest)
out_dir.mkdir(parents=True, exist_ok=True)
for entry in data["songs"]:
    url = str(entry.get("vk_url", ""))
    m = re.search(r"_(\d+)$", url)
    if not m:
        continue
    media = manifest.parent / str(entry["file"])
    if not media.is_file():
        raise SystemExit(f"missing {media}")
    dest = out_dir / f"vk-{m.group(1)}.jpg"
    subprocess.run(
        ["ffmpeg", "-y", "-ss", "3", "-i", str(media), "-frames:v", "1", "-q:v", "2", str(dest)],
        check=True,
        capture_output=True,
    )
    print(dest.name)
PY