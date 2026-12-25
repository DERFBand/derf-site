#!/usr/bin/env bash
set -euo pipefail
# shellcheck source=_lib.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_lib.sh"
# shellcheck source=_venv.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_venv.sh"

PY_FILES=()
while IFS= read -r f; do
  case "${f}" in
    backend/app/*.py | backend/tests/*.py | backend/seed_default_data.py | backend/smoke_test.py)
      PY_FILES+=("${f}")
      ;;
  esac
done < <(derf_git_changed_files "${DERF_AUDIT_BASE}")

if [[ ${#PY_FILES[@]} -eq 0 ]]; then
  echo "lint-backend-changed: no backend Python changes — skip"
  exit 0
fi

cd "${DERF_ROOT}/backend"
derf_step "Ruff (${#PY_FILES[@]} files)"
ruff check "${PY_FILES[@]#backend/}"

derf_step "Mypy (touched modules)"
MYPY_TARGETS=()
for f in "${PY_FILES[@]}"; do
  rel="${f#backend/}"
  case "${rel}" in
    app/*) MYPY_TARGETS+=("${rel}") ;;
  esac
done
if [[ ${#MYPY_TARGETS[@]} -gt 0 ]]; then
  mypy --follow-imports=skip "${MYPY_TARGETS[@]}"
fi

derf_step "Pylint (fail-under 9.0, app/ only)"
export PYTHONPATH="${DERF_ROOT}/backend${PYTHONPATH:+:${PYTHONPATH}}"
for f in "${PY_FILES[@]}"; do
  rel="${f#backend/}"
  case "${rel}" in
    app/*) pylint --rcfile=pyproject.toml "${rel}" ;;
  esac
done

derf_step "Bandit"
REL=()
for f in "${PY_FILES[@]}"; do REL+=("${f#backend/}"); done
bandit -c pyproject.toml -q "${REL[@]}"
