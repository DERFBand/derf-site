#!/bin/bash
# Update the DERF site that is already running on derfband.com.
#
# The frontend is built under /var/tmp. The live Next process, node_modules
# and .next stay in place until that build has finished. The build runs in a
# memory-capped scope so the live site keeps serving. Nginx on 127.0.0.1:8443
# is not modified.
#
# Optional visit counters are copied from frontend/.env.local into the build.
# Leave them unset until the counter numbers exist:
#   NEXT_PUBLIC_YM_ID=<numeric Yandex Metrika counter>
#   NEXT_PUBLIC_GA_ID=G-XXXXXXXX
#
# Remote publish: see .cursor/skills/derf-deploy-prod/SKILL.md (SSH alias in operator ~/.ssh/config).
# Only one deploy may run at a time (/run/lock/derfband-deploy.lock via flock).
set -eEuo pipefail

ROOT=/var/www/derf-site
API_URL=https://derfband.com
NGINX_SITE=/etc/nginx/sites-available/derf-tls
BUILD=/var/tmp/derf-build
SNAP=/var/tmp/derf-snap
LOCK_FILE=/run/lock/derfband-deploy.lock
LOCK_FD=9
MEMINFO=/proc/meminfo
BUILD_RESERVE_KB=786432
PHASE=idle
ORIG=
MERGED=0
ENV_CREATED=0
VENV_READY=0

if [[ "${CONFIRM:-}" != "1" ]]; then
  echo "Refusing to run. Set CONFIRM=1 to update ${ROOT} and restart derf-backend and derf-frontend."
  exit 1
fi

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Run as root: sudo CONFIRM=1 bash $0"
  exit 1
fi

if [[ ! -d "${ROOT}/.git" || ! -f "${NGINX_SITE}" ]]; then
  echo "This script is for the derfband.com server (${ROOT})."
  exit 1
fi

release_deploy_lock() {
  flock -u "${LOCK_FD}" 2>/dev/null || true
  rm -f "${LOCK_FILE}"
}

acquire_deploy_lock() {
  if ! command -v flock >/dev/null 2>&1; then
    echo "flock(1) is required so only one deploy runs at a time."
    exit 1
  fi
  mkdir -p "$(dirname "${LOCK_FILE}")"
  eval "exec ${LOCK_FD}>\"${LOCK_FILE}\""
  if ! flock -n "${LOCK_FD}"; then
    local holder="unknown"
    read -r holder <"${LOCK_FILE}" 2>/dev/null || true
    echo "Another deploy is already running (lock ${LOCK_FILE}, pid ${holder})."
    exit 1
  fi
  printf '%s\n' "$$" >&"${LOCK_FD}"
}

gitc() {
  git -C "${ROOT}" -c safe.directory="${ROOT}" "$@"
}

is_artifact() {
  case "$1" in
    frontend/node_modules/*|frontend/.next/*|tmp.pbm|*/__pycache__/*|*.pyc) return 0 ;;
    *) return 1 ;;
  esac
}

nginx_hash() {
  sha256sum "${NGINX_SITE}" | awk '{print $1}'
}

load_prerender_node_helpers() {
  local script_dir
  if [[ -f "${ROOT}/deploy/prerender-node.sh" ]]; then
    # shellcheck source=prerender-node.sh
    source "${ROOT}/deploy/prerender-node.sh"
    return 0
  fi
  script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  if [[ -f "${script_dir}/prerender-node.sh" ]]; then
    # shellcheck source=prerender-node.sh
    source "${script_dir}/prerender-node.sh"
    return 0
  fi
  return 1
}

# A killed run can leave the only copy of node_modules or .next in SNAP.
recover_interrupted() {
  local moved=0
  if [[ ! -d "${ROOT}/frontend/.next" && -d "${SNAP}/next" ]]; then
    mv "${SNAP}/next" "${ROOT}/frontend/.next"
    moved=1
  fi
  if [[ ! -d "${ROOT}/frontend/node_modules" && -d "${SNAP}/node_modules" ]]; then
    mv "${SNAP}/node_modules" "${ROOT}/frontend/node_modules"
    moved=1
  fi
  if [[ ! -d "${ROOT}/backend/venv" && -d "${SNAP}/venv" ]]; then
    mv "${SNAP}/venv" "${ROOT}/backend/venv"
    moved=1
  fi
  if [[ "${moved}" -eq 1 ]]; then
    systemctl start derf-backend || true
    systemctl start derf-frontend || true
  fi
}

# Sparse-checkout drops the tracked files inside frontend/.next. Park the live
# trees first so a rollback can still start the current site.
park_runtime() {
  rm -rf "${SNAP}"
  mkdir -p "${SNAP}"
  if [[ -d "${ROOT}/frontend/.next" ]]; then
    mv "${ROOT}/frontend/.next" "${SNAP}/next"
  fi
  if [[ -d "${ROOT}/frontend/node_modules" ]]; then
    mv "${ROOT}/frontend/node_modules" "${SNAP}/node_modules"
  fi
}

read_available_memory_kb() {
  awk '/MemAvailable:/ {print $2}' "${MEMINFO}"
}

# Keep enough free memory for the live frontend and the backend.
# The isolated build is killed inside its own scope before the kernel OOM
# killer would choose a process.
compute_build_memory_max_kb() {
  local avail_kb="$1"
  local budget_kb=$((avail_kb - BUILD_RESERVE_KB))
  if [[ "${budget_kb}" -le 0 ]]; then
    return 1
  fi
  printf '%s\n' "${budget_kb}"
}

run_capped() {
  local -a props=(-p "MemoryMax=${BUILD_MEMORY_MAX_KB}K")
  # Older systemd rejects OOMScoreAdjust on transient scopes; build still runs capped.
  if systemd-run --scope --quiet --collect -p "OOMScoreAdjust=1000" -- true 2>/dev/null; then
    props+=(-p "OOMScoreAdjust=1000")
  fi
  systemd-run --scope --quiet --collect "${props[@]}" -- "$@"
}

limit_build_workers() {
  python3 - "$1" <<'PY'
import sys
from pathlib import Path

path = Path(sys.argv[1])
text = path.read_text()
needle = "module.exports = {"
if needle not in text:
    raise SystemExit(f"{path} has no Next config export")
if "cpus:" not in text:
    text = text.replace(needle, needle + "\n  experimental: { cpus: 1 },", 1)
    path.write_text(text)
PY
}

restore_source() {
  if [[ "${MERGED}" -ne 1 || -z "${ORIG}" ]]; then
    return 0
  fi
  if [[ -f "${SNAP}/src.tar" ]]; then
    tar -C "${ROOT}" -xf "${SNAP}/src.tar"
  fi
  if [[ -s "${SNAP}/added.txt" ]]; then
    while IFS= read -r path; do
      [[ -z "${path}" ]] && continue
      rm -f "${ROOT}/${path}"
    done < "${SNAP}/added.txt"
  fi
  gitc reset --mixed "${ORIG}"
  MERGED=0
}

restore_runtime() {
  if [[ -d "${SNAP}/next" ]]; then
    rm -rf "${ROOT}/frontend/.next"
    mv "${SNAP}/next" "${ROOT}/frontend/.next"
  fi
  if [[ -d "${SNAP}/node_modules" ]]; then
    rm -rf "${ROOT}/frontend/node_modules"
    mv "${SNAP}/node_modules" "${ROOT}/frontend/node_modules"
  fi
  if [[ "${VENV_READY}" -eq 1 && -d "${SNAP}/venv" ]]; then
    rm -rf "${ROOT}/backend/venv"
    mv "${SNAP}/venv" "${ROOT}/backend/venv"
  fi
  if [[ -f "${SNAP}/env.local" ]]; then
    mv "${SNAP}/env.local" "${ROOT}/frontend/.env.local"
  elif [[ "${ENV_CREATED}" -eq 1 ]]; then
    rm -f "${ROOT}/frontend/.env.local"
  fi
  systemctl restart derf-backend || true
  systemctl restart derf-frontend || true
}

on_exit() {
  local rc=$?
  trap - EXIT INT TERM
  release_deploy_lock
  if [[ "${rc}" -ne 0 && "${PHASE}" == "swapping" ]]; then
    restore_source || true
    restore_runtime || true
  fi
  exit "${rc}"
}
trap on_exit EXIT
trap 'exit 1' INT TERM

acquire_deploy_lock

write_api_url() {
  python3 - "$1" <<'PY'
import sys
from pathlib import Path
path = Path(sys.argv[1])
lines = path.read_text().splitlines() if path.exists() else []
kept = [
    line for line in lines
    if not line.startswith("NEXT_PUBLIC_API_URL=")
    and not line.startswith("CATALOG_API_BASE_URL=")
]
kept.append("NEXT_PUBLIC_API_URL=https://derfband.com")
kept.append("CATALOG_API_BASE_URL=http://127.0.0.1:8000")
path.parent.mkdir(parents=True, exist_ok=True)
path.write_text("\n".join(kept) + "\n")
PY
}

NGINX_BEFORE="$(nginx_hash)"
avail_kb="$(df -Pk "${ROOT}" | awk 'NR==2 {print $4}')"
if [[ "${avail_kb}" -lt 2000000 ]]; then
  echo "Less than 2 GB free on ${ROOT}. Aborting before any change."
  exit 1
fi

cd "${ROOT}"
recover_interrupted
gitc fetch origin main
if ! gitc merge-base --is-ancestor HEAD origin/main; then
  echo "origin/main is not a fast-forward of the server checkout. Aborting."
  exit 1
fi
if ! gitc diff --quiet -- . ':(exclude)frontend/node_modules' ':(exclude)frontend/.next' ':(exclude)tmp.pbm' ':(exclude)**/__pycache__' \
  || ! gitc diff --cached --quiet -- . ':(exclude)frontend/node_modules' ':(exclude)frontend/.next' ':(exclude)tmp.pbm' ':(exclude)**/__pycache__'; then
  echo "Tracked source files on the server differ from HEAD. Aborting."
  exit 1
fi
if [[ "$(gitc rev-parse HEAD)" == "$(gitc rev-parse origin/main)" ]]; then
  echo "Server is already at $(gitc rev-parse --short HEAD). Not restarting."
  exit 0
fi

echo "Building $(gitc rev-parse --short HEAD) -> $(gitc rev-parse --short origin/main)"
PHASE=building
if [[ ! -r "${MEMINFO}" ]]; then
  echo "Cannot read available memory from ${MEMINFO}. Aborting before the build."
  exit 1
fi
if ! command -v systemd-run >/dev/null; then
  echo "systemd-run is required to cap the frontend build. Aborting before the build."
  exit 1
fi
avail_mem_kb="$(read_available_memory_kb)"
if ! BUILD_MEMORY_MAX_KB="$(compute_build_memory_max_kb "${avail_mem_kb}")"; then
  echo "Less than $(( BUILD_RESERVE_KB / 1024 )) MB available. Aborting before the build."
  exit 1
fi
# The live frontend keeps serving while this isolated build runs.
rm -rf "${BUILD}"
mkdir -p "${BUILD}"
gitc archive origin/main \
  backend \
  frontend/scripts \
  frontend/src \
  frontend/public \
  frontend/package.json \
  frontend/package-lock.json \
  frontend/jest.config.js \
  frontend/jest.setup.js \
  frontend/next.config.js \
  frontend/next-i18next.config.js \
  frontend/postcss.config.js \
  frontend/tailwind.config.js \
  | tar -x -C "${BUILD}"
if [[ -f "${ROOT}/frontend/.env.local" ]]; then
  cp "${ROOT}/frontend/.env.local" "${BUILD}/frontend/.env.local"
fi
write_api_url "${BUILD}/frontend/.env.local"
limit_build_workers "${BUILD}/frontend/next.config.js"
if ! load_prerender_node_helpers; then
  echo "deploy/prerender-node.sh is missing; cannot select Node for the frontend build."
  exit 1
fi
BUILD_NODE=""
if ! BUILD_NODE="$(select_prerender_node)"; then
  echo "No Node.js binary found for the frontend build."
  exit 1
fi
if ! node_meets_prerender_minimum "${BUILD_NODE}"; then
  echo "Frontend build needs Node.js ${PRERENDER_MIN_NODE_MAJOR}+ (selected ${BUILD_NODE}, major $(node_major_version "${BUILD_NODE}" || echo unknown))."
  exit 1
fi
BUILD_NODE_PATH="$(prerender_node_path_prefix "${BUILD_NODE}"):${PATH}"
pushd "${BUILD}/frontend" >/dev/null
# Production build does not need eslint, jest, or playwright (prerender job installs Playwright).
run_capped env PATH="${BUILD_NODE_PATH}" npm ci --omit=dev --no-fund --loglevel=error
for _ in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fsS http://127.0.0.1:8000/health >/dev/null; then
    break
  fi
  sleep 1
done
if ! curl -fsS http://127.0.0.1:8000/health >/dev/null; then
  echo "Backend must be healthy on 127.0.0.1:8000 before the frontend build (catalog SSG)."
  exit 1
fi
build_frontend() {
  run_capped env PATH="${BUILD_NODE_PATH}" NODE_OPTIONS=--max-old-space-size=768 \
    NEXT_PUBLIC_API_URL="${API_URL}" \
    CATALOG_API_BASE_URL=http://127.0.0.1:8000 \
    NEXT_TELEMETRY_DISABLED=1 \
    npm run build
}
if ! build_frontend; then
  poly="node_modules/next/dist/build/polyfills/polyfill-nomodule.js"
  if [[ ! -f "${poly}" && -f "${ROOT}/frontend/${poly}" ]]; then
    cp "${ROOT}/frontend/${poly}" "${poly}"
  fi
  rm -rf .next
  echo "Frontend build failed once. Retrying."
  build_frontend
fi
if command -v rg >/dev/null && rg -q 'catalogFailed":true' .next/server/pages 2>/dev/null; then
  echo "Frontend SSG produced catalogue pages with catalogFailed:true. Aborting before swap."
  rg -l 'catalogFailed":true' .next/server/pages 2>/dev/null | head -20 || true
  exit 1
fi
popd >/dev/null

# The new build is ready. Stop the live frontend, park its runtime, then
# update the checkout. Sparse-checkout would otherwise delete tracked files
# inside the live .next tree while Next is still serving them.
PHASE=swapping
systemctl stop derf-frontend
park_runtime

# origin/main also tracks .next. Those patterns keep the parked trees out of
# the checkout and do not materialize the committed copies.
gitc sparse-checkout set --no-cone '*' '!frontend/node_modules/**' '!frontend/.next/**' '!**/__pycache__/**' '!tmp.pbm'
ORIG="$(gitc rev-parse HEAD)"
: > "${SNAP}/added.txt"
: > "${SNAP}/changed.txt"
gitc diff --name-status HEAD origin/main > "${SNAP}/names.txt"
while IFS=$'\t' read -r status path extra; do
  [[ -z "${path}" ]] && continue
  if [[ "${status}" == R* || "${status}" == C* ]]; then
    if ! is_artifact "${path}" && [[ -e "${ROOT}/${path}" ]]; then
      printf '%s\n' "${path}" >> "${SNAP}/changed.txt"
    fi
    if [[ -n "${extra}" ]] && ! is_artifact "${extra}"; then
      printf '%s\n' "${extra}" >> "${SNAP}/added.txt"
    fi
    continue
  fi
  is_artifact "${path}" && continue
  case "${status}" in
    A*) printf '%s\n' "${path}" >> "${SNAP}/added.txt" ;;
  esac
  if [[ -e "${ROOT}/${path}" ]]; then
    printf '%s\n' "${path}" >> "${SNAP}/changed.txt"
  fi
done < "${SNAP}/names.txt"
if [[ -s "${SNAP}/changed.txt" ]]; then
  tar -C "${ROOT}" -cf "${SNAP}/src.tar" -T "${SNAP}/changed.txt"
fi
gitc merge --ff-only origin/main
MERGED=1

systemctl stop derf-backend
mv "${BUILD}/frontend/.next" "${ROOT}/frontend/.next"
mv "${BUILD}/frontend/node_modules" "${ROOT}/frontend/node_modules"
chown -R derf:derf "${ROOT}/frontend/.next" "${ROOT}/frontend/node_modules"

cp -a "${ROOT}/backend/venv" "${SNAP}/venv"
VENV_READY=1
"${ROOT}/backend/venv/bin/pip" install -q -r "${BUILD}/backend/requirements.txt"

if [[ -f "${ROOT}/frontend/.env.local" ]]; then
  cp "${ROOT}/frontend/.env.local" "${SNAP}/env.local"
  write_api_url "${ROOT}/frontend/.env.local"
else
  write_api_url "${ROOT}/frontend/.env.local"
  ENV_CREATED=1
fi

systemctl start derf-backend
for _ in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fsS http://127.0.0.1:8000/health >/dev/null; then
    break
  fi
  sleep 1
done
curl -fsS http://127.0.0.1:8000/health >/dev/null

systemctl reset-failed derf-frontend || true
systemctl start derf-frontend
curl -fsS -o /dev/null http://127.0.0.1:8000/api/v1/content/links
ready=0
for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
  if curl -fsS -o /dev/null http://127.0.0.1:3000/; then
    ready=1
    break
  fi
  sleep 1
done
if [[ "${ready}" -ne 1 ]]; then
  echo "Frontend did not answer on port 3000."
  exit 1
fi

PRERENDER_ROOT="${PRERENDER_ROOT:-/var/www/derf-prerender}"
PRERENDER_MODE="${PRERENDER_MODE:-background}"
PRERENDER_LOCK="${PRERENDER_LOCK:-/run/lock/derf-prerender.lock}"
PRERENDER_CONCURRENCY="${PRERENDER_CONCURRENCY:-2}"
PRERENDER_JOB="${ROOT}/deploy/prerender-job.sh"

warn_empty_prerender_root() {
  local snapshot_count=0
  if [[ -d "${PRERENDER_ROOT}" ]]; then
    snapshot_count="$(find "${PRERENDER_ROOT}" -type f -name 'index.html' 2>/dev/null | wc -l | tr -d '[:space:]')"
  fi
  if [[ "${snapshot_count}" -eq 0 ]]; then
    echo "WARNING: ${PRERENDER_ROOT} has no prerender HTML yet."
    echo "Crawlers without JavaScript may only see the Next.js shell until the prerender job finishes."
    echo "Merge deploy/derf-tls-prerender.locations.conf into ${NGINX_SITE}, reload nginx, then rerun deploy/verify-prod-seo.sh on the host."
  fi
}

sync_prerender_snapshots() {
  local script="${ROOT}/frontend/scripts/prerender.mjs"
  [[ -f "${script}" ]] || return 0
  if [[ "${SKIP_PRERENDER:-}" == "1" ]]; then
    echo "Skipping prerender (SKIP_PRERENDER=1)."
    return 0
  fi
  if [[ ! -x "${PRERENDER_JOB}" && ! -f "${PRERENDER_JOB}" ]]; then
    echo "WARNING: ${PRERENDER_JOB} is missing; skipping prerender."
    return 0
  fi
  if ! load_prerender_node_helpers; then
    echo "WARNING: deploy/prerender-node.sh is missing; skipping prerender."
    return 0
  fi
  local prerender_node=""
  if ! prerender_node="$(select_prerender_node)"; then
    echo "WARNING: No Node.js binary found; skipping prerender."
    return 0
  fi
  if ! node_meets_prerender_minimum "${prerender_node}"; then
    echo "WARNING: Prerender needs Node.js ${PRERENDER_MIN_NODE_MAJOR}+ (selected ${prerender_node}, major $(node_major_version "${prerender_node}" || echo unknown))."
    echo "Install Node 20 on the server (for example the node20 package from NodeSource) and rerun deploy."
  fi
  chmod +x "${PRERENDER_JOB}" 2>/dev/null || true
  mkdir -p "${PRERENDER_ROOT}"
  local staging="/var/tmp/derf-prerender-staging-$$"
  if [[ "${PRERENDER_MODE}" == "foreground" ]]; then
    echo "Prerender (foreground, concurrency=${PRERENDER_CONCURRENCY}) into staging, then publish."
    STAGING="${staging}" ROOT="${ROOT}" PRERENDER_ROOT="${PRERENDER_ROOT}" \
      PRERENDER_LOCK="${PRERENDER_LOCK}" PRERENDER_CONCURRENCY="${PRERENDER_CONCURRENCY}" \
      bash "${PRERENDER_JOB}" || echo "Prerender step failed; the live Next.js site is still serving."
    warn_empty_prerender_root
    return 0
  fi
  echo "Prerender (background, concurrency=${PRERENDER_CONCURRENCY}); deploy continues. Log: ${PRERENDER_LOG:-/var/log/derf-prerender.log}"
  nohup env STAGING="${staging}" ROOT="${ROOT}" PRERENDER_ROOT="${PRERENDER_ROOT}" \
    PRERENDER_LOCK="${PRERENDER_LOCK}" PRERENDER_CONCURRENCY="${PRERENDER_CONCURRENCY}" \
    bash "${PRERENDER_JOB}" >/dev/null 2>&1 &
  echo "Prerender job started in background (pid $!)."
  return 0
}
sync_prerender_snapshots

# Prerender serves static HTML for GET /; Next.js is still required for /_next/ and API routes.
if ! homepage_body="$(curl -fsS --resolve derfband.com:8443:127.0.0.1 https://derfband.com:8443/ru)"; then
  echo "https://derfband.com:8443/ru did not answer."
  exit 1
fi
if ! printf '%s' "${homepage_body}" | grep -q 'data-prerender-ready'; then
  if ! curl -fsS -D - -o /dev/null --resolve derfband.com:8443:127.0.0.1 https://derfband.com:8443/ru | grep -qi '^x-powered-by: Next.js'; then
    echo "https://derfband.com:8443/ru is neither prerender HTML nor the Next site."
    exit 1
  fi
fi
if [[ ! -f "${ROOT}/frontend/.next/server/next-font-manifest.json" ]]; then
  echo "Next.js build is incomplete (missing next-font-manifest.json). Rerun npm run build before swapping .next."
  exit 1
fi
if ! www_headers="$(curl -sS -D - -o /dev/null --resolve www.derfband.com:8443:127.0.0.1 https://www.derfband.com:8443/ru)"; then
  echo "https://www.derfband.com:8443/ru did not answer."
  exit 1
fi
if ! printf '%s\n' "${www_headers}" | grep -qiE '^HTTP/[^ ]+ 301'; then
  echo "https://www.derfband.com:8443/ru is not redirected. Merge deploy/derf-tls-www.server.conf into ${NGINX_SITE}, reload nginx, then rerun this deploy."
  exit 1
fi
if ! printf '%s\n' "${www_headers}" | grep -qi '^location: https://derfband.com/ru[[:space:]]*$'; then
  echo "https://www.derfband.com:8443/ru does not redirect to https://derfband.com/ru. Merge deploy/derf-tls-www.server.conf into ${NGINX_SITE}, reload nginx, then rerun this deploy."
  exit 1
fi
if ! curl -fsS -D - -o /dev/null --resolve derfband.com:8443:127.0.0.1 https://derfband.com:8443/media | grep -qi '^x-powered-by: Next.js'; then
  echo "https://derfband.com:8443/media is not the Next.js gallery. Merge deploy/derf-tls-media.locations.conf into ${NGINX_SITE}, reload nginx, then rerun this deploy."
  exit 1
fi
# Next.js also serves these files while it is up. A missing picture must not
# reach Next.js, or a swap that stops the frontend returns the HTML placeholder.
if ! curl -fsS -D - -o /dev/null --resolve derfband.com:8443:127.0.0.1 https://derfband.com:8443/assets/logo.png | grep -qi '^content-type: image/png'; then
  echo "https://derfband.com:8443/assets/logo.png is not a PNG. Merge deploy/derf-tls-assets.locations.conf into ${NGINX_SITE}, reload nginx, then rerun this deploy."
  exit 1
fi
if ! missing_asset_headers="$(curl -sS -D - -o /dev/null --resolve derfband.com:8443:127.0.0.1 https://derfband.com:8443/assets/missing-derf-picture.jpg)"; then
  echo "https://derfband.com:8443/assets/missing-derf-picture.jpg did not answer."
  exit 1
fi
if printf '%s\n' "${missing_asset_headers}" | grep -qi '^x-powered-by: Next.js'; then
  echo "https://derfband.com:8443/assets/ is still served by Next.js. Merge deploy/derf-tls-assets.locations.conf into ${NGINX_SITE}, reload nginx, then rerun this deploy."
  exit 1
fi
if ! grep -q 'location /api/v1/ws/' "${NGINX_SITE}"; then
  echo "Live chat websocket is not proxied. Merge deploy/derf-tls-ws.locations.conf into ${NGINX_SITE}, reload nginx, then rerun this deploy."
  exit 1
fi
if ! cors_headers="$(curl -sS -D - -o /dev/null -X OPTIONS --resolve derfband.com:8443:127.0.0.1 \
  -H 'Origin: https://derfband.com' \
  -H 'Access-Control-Request-Method: GET' \
  -H 'Access-Control-Request-Headers: x-requested-with, content-type' \
  'https://derfband.com:8443/api/v1/content/home?lang=ru')"; then
  echo "OPTIONS preflight for /api/v1/content/home did not answer."
  exit 1
fi
if printf '%s\n' "${cors_headers}" | grep -qiE '^HTTP/[^ ]+ 403'; then
  echo "OPTIONS preflight for /api/ returns 403 from nginx. Merge deploy/derf-tls-api.locations.conf into ${NGINX_SITE}, reload nginx, then rerun this deploy."
  exit 1
fi
if ! printf '%s\n' "${cors_headers}" | grep -qiE '^HTTP/[^ ]+ (200|204)'; then
  echo "OPTIONS preflight for /api/v1/content/home did not succeed. Merge deploy/derf-tls-api.locations.conf into ${NGINX_SITE}, reload nginx, then rerun this deploy."
  exit 1
fi

PHASE=idle
NGINX_AFTER="$(nginx_hash)"
if [[ "${NGINX_BEFORE}" != "${NGINX_AFTER}" ]]; then
  echo "Nginx site file changed during the deploy. That was not supposed to happen."
  exit 1
fi

if ! sudo -u derf env HOME=/tmp bash -c 'cd /var/www/derf-site/backend && ./venv/bin/python -' <<'PY'
import asyncio

from sqlmodel import select

from app.db.session import AsyncSessionLocal
from app.models import MediaItem

PLACEHOLDER = "/assets/logo-placeholder.svg"


async def main() -> None:
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(MediaItem).where(MediaItem.is_featured.is_(True)))
        photos = [item for item in result.all() if item.media_type == "photo"]
        if not any(item.url != PLACEHOLDER for item in photos):
            print("no other featured photo")
            return
        changed = 0
        for item in photos:
            if item.url == PLACEHOLDER:
                item.is_featured = False
                session.add(item)
                changed += 1
        await session.commit()
        print(f"unset featured on {changed} placeholder rows")


asyncio.run(main())
PY
then
  echo "Site is up. The placeholder photo was left as it is."
fi

rm -rf "${BUILD}" "${SNAP}"
echo "Deployed $(gitc rev-parse --short HEAD). Nginx was not modified."
