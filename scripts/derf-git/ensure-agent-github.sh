#!/usr/bin/env bash
set -euo pipefail
R="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
[[ $(gh api user --jq .login) == derf ]] || { echo need derf >&2; exit 1; }
S=$(gh auth status 2>&1 | sed -n "s/.*Token scopes: //p" | tr -d "'")
[[ $S == *repo* && $S == *workflow* ]] || { echo need workflow scope >&2; exit 1; }
git -C "$R" remote get-url upstream | grep -q DERFBand/derf-site
echo ensure-agent-github: OK
