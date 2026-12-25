#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_lib.sh"

BASE="${DERF_AUDIT_BASE}"
if ! git -C "${DERF_ROOT}" rev-parse --verify "${BASE}" >/dev/null 2>&1; then
  echo "check-suppressions: base ref ${BASE} not found; git fetch upstream main" >&2
  exit 1
fi

DIFF_FILE="$(mktemp)"
trap 'rm -f "${DIFF_FILE}"' EXIT
{
  git -C "${DERF_ROOT}" diff "${BASE}" 2>/dev/null || true
  git -C "${DERF_ROOT}" diff --cached "${BASE}" 2>/dev/null || true
} >"${DIFF_FILE}"

if [[ ! -s "${DIFF_FILE}" ]]; then
  echo "check-suppressions: no diff — OK"
  exit 0
fi

python3 - "${DIFF_FILE}" <<'PYIN'
import re
import sys

SKIP_PREFIXES = (
    "frontend/.next/",
    "frontend/node_modules/",
    "frontend/out/",
    "frontend/coverage/",
    "backend/.venv-lint/",
    "package-lock.json",
)
CODE_SUFFIXES = (".py", ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs")

diff_path = sys.argv[1]
rx = re.compile(
    r"(# noqa|noqa:|type:\s*ignore|eslint-disable|biome-ignore|pylint:\s*disable|@ts-ignore|@ts-nocheck)",
    re.I,
)
hits = []
cur_file = None
for line in open(diff_path, encoding="utf-8", errors="replace"):
    if line.startswith("+++ b/"):
        cur_file = line[6:].strip()
        continue
    if not line.startswith("+") or line.startswith("+++"):
        continue
    if not cur_file or not cur_file.endswith(CODE_SUFFIXES):
        continue
    if cur_file.startswith(SKIP_PREFIXES):
        continue
    body = line[1:]
    if rx.search(body):
        hits.append((cur_file, body.rstrip()))
if hits:
    print("XL1: new suppressions in diff (forbidden):", file=sys.stderr)
    for path, text in hits:
        print(f"  {path}: {text}", file=sys.stderr)
    sys.exit(1)
print("check-suppressions: OK")
PYIN

