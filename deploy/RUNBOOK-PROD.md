# Production runbook (derfband.com)

For agents: `.cursor/skills/derf-deploy-prod/SKILL.md`. Pipeline: `.cursor/skills/derf-project-pipeline/SKILL.md`.

## Normal deploy

1. Merge PR to `DERFBand/derf-site` `main`.
2. On the VPS, use **`deploy/derfband.sh` from that `main`** (not an old agent checkout).
3. `CONFIRM=1` — script builds frontend under `/var/tmp`, then swaps units.
4. Optional: `deploy/verify-prod-catalog.sh` when catalogue JSON changed.

## Concurrency

Only one deploy process. Expected pattern in `derfband.sh`:

- Lock file `/run/lock/derfband-deploy.lock`
- `flock -n` — second invoker must exit immediately with a clear message
- Release lock in `on_exit`

If two deploys raced (ticket runner + manual retries), expect corrupted build dir and «coming soon» until a **single** successful deploy completes.

## Architecture reminders

- Nginx listens on `127.0.0.1:8443`; public 443 is VPN-forwarded — **do not restart VPN** for a site update.
- Prerender snapshots under `/var/www/derf-prerender` when `frontend/scripts/prerender.mjs` runs during deploy.
- `deploy/derf-tls-*.conf` snippets are merged on the server separately; `derfband.sh` does not install them.

## Incident checklist

1. `systemctl status derf-frontend derf-backend` (names per `systemd/` in repo).
2. Recent deploy logs — failed `npm ci` / `next build`?
3. Another `derfband.sh` still holding flock?
4. After fix: one deploy from fresh `origin/main` script.
5. Verify homepage and `verify-prod-catalog.sh`.

## What agents must not do

- Ask the user to «just run watch» instead of deploying after AUDIT_PASS.
- Deploy from a branch that never merged deploy fixes (flock, issue #40).
- Edit production nginx or VPN without a dedicated infra issue.