#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_lib.sh"
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_venv.sh"

cd "${DERF_ROOT}/backend"
derf_step "Ruff (full app + tests)"
ruff check app tests

derf_step "Mypy (app)"
mypy app

derf_step "Pylint (app)"
pylint --rcfile=pyproject.toml app

derf_step "Bandit (app)"
bandit -c pyproject.toml -q -r app
