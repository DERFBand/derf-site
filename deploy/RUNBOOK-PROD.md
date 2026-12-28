# Production runbook (derfband.com)

This file is in the public repository. It documents **on-host layout**, nginx merge snippets, and verification — not remote access. Do not put SSH users, ports, host aliases, or copy-paste `scp`/`ssh` publish commands here (same rule as the root README).

**Remote publish** (upload `deploy/derfband.sh` from an operator machine, `CONFIRM=1`, flock): `.cursor/skills/derf-deploy-prod/SKILL.md`. Pipeline: `.cursor/skills/derf-project-pipeline/SKILL.md`.

## Host layout

The live checkout is `/var/www/derf-site` on the production host. Two systemd units, both bound to localhost, run the site as user `derf`:

* `derf-frontend` — `next start` on `127.0.0.1:3000`
* `derf-backend` — uvicorn on `127.0.0.1:8000` (`HOME=/tmp`, because the unit sets `ProtectHome=true`)

Nginx terminates HTTPS for derfband.com (Let's Encrypt). The live merge target is `/etc/nginx/sites-available/derf-tls`. Repository snippets use `listen 127.0.0.1:8443` so `deploy/derfband.sh` can smoke-test routing with `curl --resolve …:8443:127.0.0.1`; visitors reach the site on port 443. Do not replace this file with the `listen 80` example in `frontend/nginx.conf`. Public HTML under `location /` is limited to GET and HEAD; `location /api/` also allows OPTIONS for CORS preflight (see `deploy/derf-tls-api.locations.conf`).

A reverse proxy in front of this tree serves the Next.js process, the picture files, and the uploaded media, and sends the API and the websocket to the backend:

* `location /` serves prerender snapshots from `/var/www/derf-prerender` when the merged `deploy/derf-tls-prerender.locations.conf` is present, otherwise proxies to Next.js on port 3000
* `location /api/` proxies to FastAPI on port 8000
* `location /api/v1/ws/` proxies the websocket to FastAPI, with `Upgrade` and `Connection`
* `location = /media` and `location = /media/` proxy to Next.js (English gallery; issue #25)
* `location ^~ /media/` serves uploaded files from `MEDIA_ROOT` (paths with a filename under `/media/…`)
* `location ^~ /assets/` serves pictures from `frontend/public` (gallery, press, song, and concert images)
* `www.derfband.com` redirects to the matching `https://derfband.com` URL

`deploy/derf-tls-media.locations.conf`, `deploy/derf-tls-assets.locations.conf`, `deploy/derf-tls-api.locations.conf`, `deploy/derf-tls-ws.locations.conf`, `deploy/derf-tls-www.server.conf`, `deploy/derf-tls-en-gb-redirect.conf`, and `deploy/derf-tls-prerender.locations.conf` are merge snippets for the live `derf-tls` file. `frontend/nginx.conf` mirrors them as a `listen 80` example. None of these snippets is applied by `deploy/derfband.sh`.

## One-time nginx merge for prerender HTML

Without `deploy/derf-tls-prerender.locations.conf` merged into `/etc/nginx/sites-available/derf-tls`, `location /` keeps proxying every page to Next.js. The deploy script still writes snapshots under `/var/www/derf-prerender`, but nginx never serves them, so crawlers without JavaScript only see the static shell.

On the VPS, in the `server` block that listens on `127.0.0.1:8443` for `derfband.com`:

1. Replace the existing `location / { … proxy_pass http://127.0.0.1:3000; … }` block with the contents of `deploy/derf-tls-prerender.locations.conf` (`location /` with `root /var/www/derf-prerender` and `location @derf_next` for the fallback proxy).
2. Run `sudo nginx -t` and reload nginx (`sudo systemctl reload nginx` or your usual command).

Confirm the merge is active:

```bash
grep -F '/var/www/derf-prerender' /etc/nginx/sites-available/derf-tls
curl -fsS https://derfband.com/ | grep -F 'data-prerender-ready="true"'
```

From the repository (operator machine or the VPS checkout), run `deploy/verify-prod-seo.sh`. It checks that `index.html` and `ru/index.html` exist under `/var/www/derf-prerender` when that directory is visible, optionally checks the live nginx file on the host, and when the public homepage is prerendered it expects an upcoming concert title from the API to appear in the HTML.

## Normal deploy

1. Merge PR to `DERFBand/derf-site` `main`.
2. Push to GitHub `main` first. The deploy script checks out that branch on the server and does not upload the local working tree. If the server is already on that commit, it exits without a restart.
3. Run **`deploy/derfband.sh` from that `main`** on the production host (not an old agent checkout). The script is not inside the checkout it updates, so operators copy the current `deploy/derfband.sh` and `deploy/prerender-node.sh` into `/tmp` on the host before invoking it. How to reach the host from a workstation is **not** documented in this public file; see `.cursor/skills/derf-deploy-prod/SKILL.md`.

4. Invoke with `CONFIRM=1` under `sudo` so the script builds the frontend under `/var/tmp`, then swaps units.
5. Optional: `deploy/verify-prod-catalog.sh` when catalogue JSON changed.

The script builds the frontend under `/var/tmp` with `NEXT_PUBLIC_API_URL=https://derfband.com` while the current site keeps serving, then fast-forwards the checkout and switches those two units to the new build. When `frontend/scripts/prerender.mjs` is present, `deploy/prerender-job.sh` refreshes HTML snapshots under `/var/www/derf-prerender` (set `SKIP_PRERENDER=1` to skip, `PRERENDER_MODE=foreground` to block until snapshots finish, default is background; tune `PRERENDER_CONCURRENCY`, log in `/var/log/derf-prerender.log`). Incremental runs always re-render locale hub pages for the new build and skip unchanged catalogue detail URLs when `backend/catalog` is unchanged. Playwright requires Node.js 20 or newer; if the default `node` on the server is older (for example Node 18), install Node 20 (NodeSource `node20` or similar) so `deploy/derfband.sh` can pick it for the prerender step. Override with `PRERENDER_NODE=/path/to/node20` if needed. Browser install errors are printed when prerender cannot run; the live Next.js deploy still completes.

Frontend dependencies are installed with `npm ci` from `frontend/package-lock.json`. `frontend/node_modules` is not part of the repository. On startup the backend inserts seed rows that are not already in the database. The unit files under `systemd/` match the running services; the script does not copy them into `/etc/systemd`.

## Concurrency

Only one deploy process. Expected pattern in `derfband.sh`:

- Lock file `/run/lock/derfband-deploy.lock`
- `flock -n` — second invoker must exit immediately with a clear message
- Release lock in `on_exit`

If two deploys raced (ticket runner + manual retries), expect corrupted build dir and «coming soon» until a **single** successful deploy completes.

## Architecture reminders

- Nginx `derf-tls` on the host; `derfband.sh` post-checks hit loopback `:8443`, public traffic uses `:443`.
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
- Edit production nginx without a dedicated infra issue.