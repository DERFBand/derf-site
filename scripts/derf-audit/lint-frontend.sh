#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_lib.sh"

cd "${DERF_ROOT}/frontend"
if [[ ! -d node_modules ]]; then
  derf_step "npm ci (frontend)"
  npm ci
fi
derf_step "ESLint (next lint)"
npm run lint:eslint
derf_step "Biome"
npm run lint:biome
