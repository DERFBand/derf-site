---
name: derf-deploy-prod
description: >-
  Production deploy triage for derfband.com: one deploy at a time (flock), stub vs
  502, derfband.sh from origin/main, verify-prod-catalog. Do not replace live
  nginx during a routine site deploy.
---

# Production deploy

Follow `.cursor/skills/derf-project-pipeline/SKILL.md` for merge-then-deploy in agent ship. This skill is **triage** when prod looks wrong or deploy fails.

## Runbook

Detailed steps: `deploy/RUNBOOK-PROD.md` (when `deploy/` exists on the branch).

## Serialize deploys

- **One** `deploy/derfband.sh` at a time — `flock` on `/run/lock/derfband-deploy.lock` (lessons 2026-12-25).
- Parallel runs corrupt `/var/tmp/derf-build`, break `node_modules`/`.next`, leave `derf-frontend` down.
- If lock busy: wait or diagnose the running PID — do not start another deploy.

## Publish from operator machine

SSH host alias, user, and port live in the operator's private `~/.ssh/config` — never commit them to this repository.

1. Merge to `DERFBand/derf-site` `main` and push GitHub `main` first (`deploy/derfband.sh` fast-forwards the server checkout from that branch).
2. From a clone at `origin/main`, upload scripts to `/tmp` on the production host (replace `PROD_SSH` with your configured alias):

```bash
scp deploy/derfband.sh deploy/prerender-node.sh PROD_SSH:/tmp/
ssh PROD_SSH 'sudo CONFIRM=1 bash /tmp/derfband.sh'
```

3. Only one deploy at a time (`flock` on `/run/lock/derfband-deploy.lock`). Optional: `deploy/verify-prod-catalog.sh` after catalogue JSON changes.

Architecture and on-host nginx steps: `deploy/RUNBOOK-PROD.md`.

## Script source

- Run **`deploy/derfband.sh` from current `origin/main`**, not from a stale copy on an issue branch (issue #40 regression).

## Symptom → action

| Symptom | Likely cause | Action |
| --- | --- | --- |
| Whole site «coming soon» static HTML | Frontend down; nginx `error_page` to stub | Check `derf-frontend` unit; fix build; redeploy **once** |
| 502 on API | Backend unit | Logs for `derf-backend`; not nginx wholesale replace |
| Catalogue counts wrong | Seed/deploy partial | `deploy/verify-prod-catalog.sh` vs `golden_fingerprint.json` |
| Prerender stale | Skipped prerender | Redeploy without `SKIP_PRERENDER=1` when HTML SEO changed |

## Do not (routine deploy)

- Replace live **nginx** `derf-tls` with a `listen 80` dev config — snippets under `deploy/derf-tls-*.conf` are **manual merge** on host, not applied by `derfband.sh`.

## Verify

```bash
deploy/verify-prod-catalog.sh   # API_URL defaults to https://derfband.com
curl -sI https://derfband.com/ | head
```

Report merge SHA, deploy exit code, verify script output, and whether the public home page shows live content (not stub).