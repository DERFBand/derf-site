#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_lib.sh"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

derf_step "XL1 check-suppressions (${DERF_AUDIT_BASE})"
"${SCRIPT_DIR}/check-suppressions.sh"
"${SCRIPT_DIR}/check-no-per-file-ignores.sh"
derf_step "DERF_LINT_MODE=${DERF_LINT_MODE}"
if [[ "${DERF_LINT_MODE}" == "full" ]]; then
  "${SCRIPT_DIR}/lint-backend.sh"
  "${SCRIPT_DIR}/lint-frontend.sh"
  "${SCRIPT_DIR}/lint-tools-py.sh"
else
  "${SCRIPT_DIR}/lint-backend-changed.sh"
  "${SCRIPT_DIR}/lint-frontend-changed.sh"
  "${SCRIPT_DIR}/lint-tools-py.sh"
fi
derf_step "lint-all: OK"
