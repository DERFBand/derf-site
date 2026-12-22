#!/usr/bin/env bash
# Compare public derfband.com catalogue counts with golden_fingerprint.json.
set -euo pipefail

API="${API_URL:-https://derfband.com}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
GOLDEN="${ROOT}/backend/catalog/golden_fingerprint.json"

events=$(curl -sf "${API}/api/v1/events" | python3 -c "import sys,json; print(len(json.load(sys.stdin)))")
songs=$(curl -sf "${API}/api/v1/content/songs" | python3 -c "import sys,json; print(len(json.load(sys.stdin)))")
read -r media videos vk_videos <<<"$(curl -sf "${API}/api/v1/media/list" | python3 -c "
import sys, json
rows = json.load(sys.stdin)
videos = [r for r in rows if r.get('media_type') == 'video']
print(len(rows), len(videos), sum(1 for r in videos if r.get('source') == 'vk'))
")"

expect_events=$(python3 -c "import json; print(json.load(open('$GOLDEN'))['events'])")
expect_songs=$(python3 -c "import json; print(json.load(open('$GOLDEN'))['songs'])")
expect_media=$(python3 -c "import json; print(json.load(open('$GOLDEN'))['media'])")
expect_videos=$(python3 -c "import json; print(json.load(open('$GOLDEN'))['videos'])")
expect_vk=$(python3 -c "import json; print(json.load(open('$GOLDEN'))['vk_videos'])")

fail=0
check() { if [[ "$1" != "$2" ]]; then echo "MISMATCH $3: got $1 expected $2"; fail=1; else echo "ok $3=$1"; fi; }
check "$events" "$expect_events" events
check "$songs" "$expect_songs" songs
check "$media" "$expect_media" media
check "$videos" "$expect_videos" videos
check "$vk_videos" "$expect_vk" vk_videos
exit "$fail"