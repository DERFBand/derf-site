#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_lib.sh"

LINT_FILES=()
while IFS= read -r f; do
  if [[ "${f}" == frontend/src/* ]] && [[ "${f}" =~ \.(js|jsx|ts|tsx)$ ]]; then
    LINT_FILES+=("${f#frontend/}")
  fi
done < <(derf_git_changed_files "${DERF_AUDIT_BASE}")

if [[ ${#LINT_FILES[@]} -eq 0 ]]; then
  echo "lint-frontend-changed: no frontend source changes — skip"
  exit 0
fi

cd "${DERF_ROOT}/frontend"
[[ -d node_modules ]] || npm ci

derf_step "ESLint (${#LINT_FILES[@]} files)"
npx eslint --max-warnings 0 "${LINT_FILES[@]}"

derf_step "Biome (${#LINT_FILES[@]} files)"
npx biome check "${LINT_FILES[@]}"
