---
name: derf-project-pipeline
description: >-
  DERFBand/derf-site shipping is automated: no manual «awaiting-merge» handoff
  to the user. Use with derf-issue-audit, derf-issue-worker, and derf-ticket-watch
  when deciding what happens after AUDIT_PASS or a green PR.
---

# derf-site — automated shipping

In **this repository**, merge, production deploy, and issue close are **not** a manual next step for the human in chat.

## What runs automatically

`derf-ticket-watch` (and `agents/derf-ticket-runner`) on a green, mergeable covering pull request:

1. Merge into `DERFBand/derf-site` `main` (CI must be green).
2. Deploy with `deploy/derfband.sh` from current `origin/main`.
3. Close the issue (`Fixes #<n>` on the PR, or `gh issue close` as fallback).

Read `.cursor/skills/derf-ticket-watch/state.json` for the last deploy note.

## Agent rules

- After **AUDIT_PASS** or a finished worker run: cite the **PR URL** and state that **shipping is automatic** via the ticket watch/runner.
- **Do not** tell the user their next step is «awaiting-merge», «смержите PR», or «задеплойте с VPS» unless automation **already failed** and `state.json` / runner logs show it.
- **Do not** treat «worker does not merge» (issue-worker skill) as «nobody merges» — the **runner/watch** merges; the issue worker only opens the PR.
- Merge or deploy from an agent chat **only** when the user explicitly orders it (e.g. «мержи #252»), or when repairing a recorded watch failure.

## After deploy (verification)

Optional catalogue check: `deploy/verify-prod-catalog.sh` against production. The watch deploy is the canonical ship; verification is diagnostic, not a gate before merge.

## Related skills

- `derf-ticket-watch` — merge + deploy + close loop
- `derf-issue-audit` — ends at AUDIT_PASS, then this pipeline
- `derf-issue-worker` — opens PR only