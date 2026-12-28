#!/usr/bin/env bash
# Run Playwright prerender into a staging directory, then publish to PRERENDER_ROOT.
# Invoked from deploy/derfband.sh (foreground or nohup background).
set -euo pipefail

ROOT="${ROOT:?ROOT is required}"
PRERENDER_ROOT="${PRERENDER_ROOT:?PRERENDER_ROOT is required}"
STAGING="${STAGING:?STAGING is required}"
PRERENDER_LOCK="${PRERENDER_LOCK:-/run/lock/derf-prerender.lock}"
PRERENDER_CONCURRENCY="${PRERENDER_CONCURRENCY:-2}"
PRERENDER_LOG="${PRERENDER_LOG:-/var/log/derf-prerender.log}"

mkdir -p "$(dirname "${PRERENDER_LOCK}")"
mkdir -p "$(dirname "${PRERENDER_LOG}")"

exec >>"${PRERENDER_LOG}" 2>&1
echo "=== derf prerender $(date -Is) pid $$ staging=${STAGING} ==="

if ! command -v flock >/dev/null 2>&1; then
  echo "flock(1) is required for prerender jobs."
  exit 1
fi

if ! command -v rsync >/dev/null 2>&1; then
  echo "rsync is required to publish prerender snapshots."
  exit 1
fi

(
  flock -n 9 || {
    echo "Another prerender job holds ${PRERENDER_LOCK}; exiting."
    exit 0
  }

  if [[ ! -f "${ROOT}/deploy/prerender-node.sh" ]]; then
    echo "Missing ${ROOT}/deploy/prerender-node.sh"
    exit 1
  fi
  # shellcheck source=prerender-node.sh
  source "${ROOT}/deploy/prerender-node.sh"

  prerender_node="$(select_prerender_node)" || {
    echo "No Node.js binary found for prerender."
    exit 1
  }
  prerender_path="$(prerender_node_path_prefix "${prerender_node}"):${PATH}"

  mkdir -p "${STAGING}"
  if [[ -d "${PRERENDER_ROOT}" ]]; then
    rsync -a "${PRERENDER_ROOT}/" "${STAGING}/"
  fi

  pushd "${ROOT}/frontend" >/dev/null
  prerender_npm="$(dirname "${prerender_node}")/npm"
  if [[ ! -x "${prerender_npm}" ]]; then
    prerender_npm=""
  fi
  if [[ ! -x ./node_modules/.bin/playwright ]]; then
    echo "Installing Playwright for prerender (production npm ci omits devDependencies)."
    if [[ -n "${prerender_npm}" ]]; then
      playwright_install=(env PATH="${prerender_path}" "${prerender_npm}" install)
    else
      playwright_install=(env PATH="${prerender_path}" npm install)
    fi
    if ! "${playwright_install[@]}" \
        --no-save --no-fund --loglevel=error playwright@^1.66.1; then
      echo "Playwright npm install failed."
      popd >/dev/null
      rm -rf "${STAGING}"
      exit 1
    fi
  fi
  if ! env PATH="${prerender_path}" "${prerender_node}" ./node_modules/.bin/playwright install chromium; then
    echo "Playwright browser install failed."
    popd >/dev/null
    rm -rf "${STAGING}"
    exit 1
  fi

  status=0
  if ! env PATH="${prerender_path}" PRERENDER_API_URL=http://127.0.0.1:8000 \
    PRERENDER_CONCURRENCY="${PRERENDER_CONCURRENCY}" \
    "${prerender_node}" scripts/prerender.mjs \
    --out "${STAGING}" \
    --base http://127.0.0.1:3000 \
    --incremental \
    --concurrency "${PRERENDER_CONCURRENCY}"; then
    status=1
  fi
  popd >/dev/null

  if [[ "${status}" -eq 0 ]]; then
    mkdir -p "${PRERENDER_ROOT}"
    rsync -a --delete "${STAGING}/" "${PRERENDER_ROOT}/"
    chown -R derf:derf "${PRERENDER_ROOT}" 2>/dev/null || true
    echo "Published prerender snapshots to ${PRERENDER_ROOT}."
  else
    echo "Prerender crawl failed; leaving the previous snapshots in ${PRERENDER_ROOT}."
  fi
  rm -rf "${STAGING}"
  exit "${status}"
) 9>"${PRERENDER_LOCK}"