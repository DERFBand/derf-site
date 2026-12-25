#!/usr/bin/env bash
# Check prerender snapshots on disk and (optionally) public HTML for catalogue SEO.
set -euo pipefail

API="${API_URL:-https://derfband.com}"
SITE="${SITE_URL:-https://derfband.com}"
PRERENDER_ROOT="${PRERENDER_ROOT:-/var/www/derf-prerender}"
NGINX_SITE="${NGINX_SITE:-/etc/nginx/sites-available/derf-tls}"

fail=0

upcoming_event_title() {
  curl -sf "${API}/api/v1/events?lang=en" | python3 -c "
import json, sys
from datetime import datetime, timezone

rows = json.load(sys.stdin)
now = datetime.now(timezone.utc)

def parse_start(value: str) -> datetime:
    text = value.replace('Z', '+00:00')
    dt = datetime.fromisoformat(text)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)

upcoming = [
    row for row in rows
    if not row.get('is_cancelled') and parse_start(row['start_at']) > now
]
upcoming.sort(key=lambda row: row['start_at'])
if not upcoming:
    print('')
    sys.exit(0)
print(upcoming[0].get('title') or '')
"
}

check_prerender_files() {
  if [[ ! -d "${PRERENDER_ROOT}" ]]; then
    echo "skip prerender on disk: ${PRERENDER_ROOT} is not a directory (set PRERENDER_ROOT or run on the VPS)"
    return 0
  fi
  local rel needle
  needle="$(upcoming_event_title)"
  for rel in index.html ru/index.html; do
    if [[ -f "${PRERENDER_ROOT}/${rel}" ]]; then
      echo "ok prerender ${rel}"
      if [[ -n "${needle}" ]] && ! grep -Fq "${needle}" "${PRERENDER_ROOT}/${rel}"; then
        echo "MISMATCH prerender ${rel}: missing upcoming event title"
        fail=1
      elif [[ -n "${needle}" ]]; then
        echo "ok prerender ${rel} contains upcoming event title"
      fi
    else
      echo "MISSING prerender ${PRERENDER_ROOT}/${rel}"
      fail=1
    fi
  done
}

nginx_serves_prerender() {
  [[ -f "${NGINX_SITE}" ]] || return 1
  grep -q '/var/www/derf-prerender' "${NGINX_SITE}" 2>/dev/null
}

check_public_html() {
  if [[ "${CHECK_PUBLIC_HTML:-1}" == "0" ]]; then
    echo "skip public HTML (CHECK_PUBLIC_HTML=0)"
    return 0
  fi
  local html
  if ! html="$(curl -sf "${SITE}/")"; then
    echo "MISSING public homepage: ${SITE}/ did not answer"
    fail=1
    return 0
  fi
  if [[ "${html}" != *'data-prerender-ready="true"'* ]]; then
    echo "skip public HTML catalogue text: homepage is still the JS shell (merge deploy/derf-tls-prerender.locations.conf into ${NGINX_SITE} or prerender dir is empty)"
    return 0
  fi
  echo "ok homepage has data-prerender-ready"
  local needle
  needle="$(upcoming_event_title)"
  if [[ -z "${needle}" ]]; then
    echo "skip public HTML event title: no upcoming events from API"
    return 0
  fi
  if [[ "${html}" == *"${needle}"* ]]; then
    echo "ok homepage HTML contains upcoming event title"
  else
    echo "MISMATCH public HTML: expected upcoming event title in prerender HTML"
    fail=1
  fi
}

check_nginx_prerender_merge() {
  if [[ "${CHECK_NGINX:-}" == "0" ]]; then
    echo "skip nginx prerender merge (CHECK_NGINX=0)"
    return 0
  fi
  if [[ ! -f "${NGINX_SITE}" ]]; then
    echo "skip nginx prerender merge: ${NGINX_SITE} not present (run on the VPS or set NGINX_SITE)"
    return 0
  fi
  if nginx_serves_prerender; then
    echo "ok nginx references ${PRERENDER_ROOT}"
  else
    echo "MISSING nginx prerender merge: ${NGINX_SITE} does not serve ${PRERENDER_ROOT}"
    fail=1
  fi
}

check_prerender_files
check_nginx_prerender_merge
check_public_html
exit "${fail}"