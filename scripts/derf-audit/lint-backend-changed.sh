#!/usr/bin/env bash
set -euo pipefail
# shellcheck source=_lib.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_lib.sh"
# shellcheck source=_venv.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_venv.sh"

PY_FILES=()
while IFS= read -r f; do
  case "${f}" in
    backend/app/forum_archive_data.py | backend/app/song_lyrics.py) continue ;;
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

derf_step "Mypy (app)"
MYPY_APP=0
for f in "${PY_FILES[@]}"; do
  case "${f#backend/}" in
    app/*) MYPY_APP=1; break ;;
  esac
done
if [[ "${MYPY_APP}" -eq 1 ]]; then
  mypy app
fi

if [[ "${MYPY_APP}" -eq 1 ]]; then
  derf_step "Pylint (fail-under 9.0, full app/)"
  export PYTHONPATH="${DERF_ROOT}/backend${PYTHONPATH:+:${PYTHONPATH}}"
  pylint --rcfile=pyproject.toml app
fi

derf_step "Bandit"
REL=()
for f in "${PY_FILES[@]}"; do REL+=("${f#backend/}"); done
bandit -c pyproject.toml -q "${REL[@]}"
