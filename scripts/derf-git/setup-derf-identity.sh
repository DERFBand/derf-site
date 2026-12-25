#!/usr/bin/env bash
set -euo pipefail
R="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
I=$(gh api users/derf --jq .id)
git -C "$R" config user.name derf
git -C "$R" config user.email "${I}+derf@users.noreply.github.com"
"$R/scripts/derf-git/ensure-agent-github.sh"
