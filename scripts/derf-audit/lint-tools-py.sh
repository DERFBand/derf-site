#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_lib.sh"
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_venv.sh"

[[ -d "${DERF_ROOT}/tools" ]] || exit 0

if [[ "${DERF_LINT_MODE}" == "full" ]]; then
  derf_step "Ruff tools (full)"
  ruff check "${DERF_ROOT}/tools"
  exit 0
fi

TOOLS=()
while IFS= read -r f; do
  case "${f}" in tools/*.py | tools/**/*.py) TOOLS+=("${f}") ;; esac
done < <(derf_git_changed_files "${DERF_AUDIT_BASE}")

if [[ ${#TOOLS[@]} -eq 0 ]]; then
  echo "lint-tools-py: no tools Python changes — skip"
  exit 0
fi
derf_step "Ruff tools (${#TOOLS[@]} files)"
ruff check "${TOOLS[@]}"
