#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_lib.sh"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
QUICK=0
[[ "${1:-}" == "--quick" ]] && QUICK=1

derf_step "XL1 check-suppressions (${DERF_AUDIT_BASE})"
"${SCRIPT_DIR}/check-suppressions.sh"
"${SCRIPT_DIR}/check-no-per-file-ignores.sh"
# Backend: full app gate (pylint 10/10 package, strict mypy).
"${SCRIPT_DIR}/lint-backend.sh"
# Frontend/tools: match CI product-linters (changed vs ${DERF_AUDIT_BASE}).
export DERF_LINT_MODE=changed
"${SCRIPT_DIR}/lint-frontend-changed.sh"
"${SCRIPT_DIR}/lint-tools-py.sh"

derf_step "Backend pytest"
(
  cd "${DERF_ROOT}/backend"
  export DATABASE_URL="${DATABASE_URL:-sqlite+aiosqlite:///./ci.db}"
  export MEDIA_ROOT="${MEDIA_ROOT:-./media}"
  export STATIC_ROOT="${STATIC_ROOT:-./static}"
  "${DERF_PYTHON}" seed_default_data.py
  "${DERF_PYTHON}" -m pytest -q
)

derf_step "Backend smoke"
(
  cd "${DERF_ROOT}/backend"
  export DATABASE_URL="${DATABASE_URL:-sqlite+aiosqlite:///./ci-smoke.db}"
  export MEDIA_ROOT="${MEDIA_ROOT:-./media}"
  export STATIC_ROOT="${STATIC_ROOT:-./static}"
  "${DERF_PYTHON}" seed_default_data.py
  "${DERF_PYTHON}" smoke_test.py
)

derf_step "Frontend tests"
(
  cd "${DERF_ROOT}/frontend"
  [[ -d node_modules ]] || npm ci
  npm run test:coverage -- --runInBand
)

if [[ "${QUICK}" -eq 0 ]]; then
  derf_step "Frontend build"
  (
    cd "${DERF_ROOT}/frontend"
    NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-http://localhost:8000}" npm run build
  )
fi
derf_step "proof-product: OK"
