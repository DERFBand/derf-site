#!/usr/bin/env bash
set -euo pipefail
# shellcheck source=_lib.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_lib.sh"

VENV="${DERF_ROOT}/backend/.venv-lint"

if [[ ! -x "${VENV}/bin/python" ]]; then
  derf_step "Creating lint venv at backend/.venv-lint (${DERF_PYTHON})"
  "${DERF_PYTHON}" -m venv "${VENV}"
  "${VENV}/bin/pip" install --upgrade pip
  "${VENV}/bin/pip" install -r "${DERF_ROOT}/backend/requirements-lint.txt"
fi

# Pylint and mypy need app imports; CI may reuse a lint venv from before runtime deps were added.
"${VENV}/bin/pip" install -q -r "${DERF_ROOT}/backend/requirements.txt"

export PATH="${VENV}/bin:${PATH}"
