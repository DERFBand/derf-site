#!/usr/bin/env bash
# Shared helpers for derf-audit scripts. Source only.
set -euo pipefail

derf_repo_root() {
  local script_dir
  script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  cd "${script_dir}/../.." && pwd
}

DERF_ROOT="$(derf_repo_root)"
export DERF_ROOT

DERF_LINT_MODE="${DERF_LINT_MODE:-changed}"
DERF_AUDIT_BASE="${DERF_AUDIT_BASE:-upstream/main}"
DERF_PYTHON="${DERF_PYTHON:-python3.11}"

derf_step() {
  printf '\n==> %s\n' "$1"
}

derf_git_changed_files() {
  local base="$1"
  local merged
  merged="$(mktemp)"
  {
    if git -C "${DERF_ROOT}" rev-parse --verify "${base}" >/dev/null 2>&1; then
      git -C "${DERF_ROOT}" diff --name-only "${base}...HEAD" 2>/dev/null || true
    fi
    git -C "${DERF_ROOT}" diff --name-only || true
    git -C "${DERF_ROOT}" diff --name-only --cached || true
  } | sort -u | grep -v '^$' >"${merged}" || true
  cat "${merged}"
  rm -f "${merged}"
}
