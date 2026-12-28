#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_lib.sh"

pyproject="${DERF_ROOT}/backend/pyproject.toml"
if grep -q '^\[tool\.ruff\.lint\.per-file-ignores\]' "${pyproject}"; then
  echo "Forbidden: [tool.ruff.lint.per-file-ignores] in backend/pyproject.toml (fix code; no rule silencing per path)." >&2
  exit 1
fi
echo "check-no-per-file-ignores: OK"