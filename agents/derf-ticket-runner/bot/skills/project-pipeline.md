---
name: derf-project-pipeline
description: >-
  DERFBand/derf-site: merge and deploy are automatic in the agent workflow — not
  a manual user step and not a separate «watch» the user must run. Use after
  AUDIT_PASS, derf-issue-audit, or derf-issue-worker when a PR is green.
---

# derf-site — agent ships (no manual handoff)

In **this project** there is **no** step where the chat tells the user to merge, deploy, or «start the watch». **Shipping runs in the same agent run** once checks and audit are done.

There is **no** reliance on `derf-ticket-watch` in chat: the user does not run it; do not mention it as «дальше подхватит watch».

## What the agent does automatically

After **AUDIT_PASS** (or an explicit user request to ship) and **green CI** on the PR (including the **Product linters** job — `scripts/derf-audit/lint-all.sh` vs `upstream/main`):

1. **Merge** the pull request into `DERFBand/derf-site` `main` (`gh pr merge`, squash if that is repo convention) when mergeable and not draft.
2. **Deploy** production using `deploy/derfband.sh` from current `origin/main` on the host (see `README.md`, `deploy/RUNBOOK-PROD.md`, `lessons.md` issue 40). Triage: `.cursor/skills/derf-deploy-prod/SKILL.md`.
3. **Close** the linked issue when the PR body has `Fixes #<n>` (GitHub may auto-close on merge); otherwise `gh issue close` if appropriate.
4. **Optional verify:** `deploy/verify-prod-catalog.sh` after deploy when catalogue changed.

Background `agents/derf-ticket-runner` (launchd) may also walk the issue queue; that is **not** a substitute for the chat agent and **not** something to assign to the user.

## Agent rules

- **Do not** end with «awaiting-merge», «смержите PR», «задеплойте с VPS», or «запустите watch».
- **Do** merge and deploy in-session when credentials and network allow; report PR URL, merge SHA, and deploy outcome.
- If `gh pr merge` or deploy fails, fix or retry (conflicts, CI, permissions) — still **do not** default to «сделайте сами» unless the user must supply a secret or physical action only they can do.

## Related skills

- `derf-issue-audit` — ends with AUDIT_PASS, then **this** pipeline runs in the same conversation
- `derf-issue-worker` — opens PR; same agent or a follow-up run merges via this skill
- `derf-platform-worker` — `NO_PULL_REQUEST` runs skip merge/deploy