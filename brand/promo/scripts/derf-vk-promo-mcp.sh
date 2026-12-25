#!/usr/bin/env bash
set -euo pipefail
_script_dir() {
  local src="${BASH_SOURCE[0]}"
  while [[ -L "${src}" ]]; do
    local dir; dir="$(cd -P "$(dirname "${src}")" && pwd)"
    src="$(readlink "${src}")"
    [[ "${src}" != /* ]] && src="${dir}/${src}"
  done
  cd -P "$(dirname "${src}")" && pwd
}
SCRIPT_DIR="$(_script_dir)"
REPO="$(cd "${SCRIPT_DIR}/../../.." && pwd)"
export PYTHONPATH="${REPO}${PYTHONPATH:+:${PYTHONPATH}}"
export PYTHONUNBUFFERED=1
cd "${REPO}"
exec "${PYTHON:-python3}" -m tools.vk_promo mcp
