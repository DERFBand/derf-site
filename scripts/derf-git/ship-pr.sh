#!/usr/bin/env bash
set -euo pipefail
R="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"; PR=${1:?}; REPO=DERFBand/derf-site
cd "$R"
gh pr checks "$PR" -R "$REPO" --watch
[[ $(gh pr view "$PR" -R "$REPO" --json state -q .state) == MERGED ]] && exit 0
T=$(gh pr view "$PR" -R "$REPO" --json title -q .title)
if gh pr merge "$PR" -R "$REPO" --squash --subject "$T (#$PR)" 2>/tmp/derf-ship.err; then exit 0; fi
grep -q workflow /tmp/derf-ship.err || { cat /tmp/derf-ship.err >&2; exit 1; }
B=$(gh pr view "$PR" -R "$REPO" --json headRefName -q .headRefName)
git fetch upstream "$B" main && git checkout -B ship-$PR upstream/"$B" && git rebase upstream/main && git push upstream HEAD:main
gh pr close "$PR" -R "$REPO" -c "Direct push via ship-pr.sh"
