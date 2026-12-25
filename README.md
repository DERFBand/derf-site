# D.E.R.F. — Official Website

The official website of the band D.E.R.F. The repository is one tree: a FastAPI backend in `backend/`, a Next.js frontend in `frontend/`, and the unit files and deploy script that run the live site.

---

## Features

The pages that exist in `frontend/src/pages/` are:

* Home (`/`)
* Music and discography (`/music`)
* Song detail (`/music/[slug]`)
* Concerts (`/shows`)
* Concert detail (`/shows/[id]`)
* Press (`/press`)
* Media gallery (`/media`)
* Forum (`/forum`) and thread view (`/forum/[id]`)
* Live chat (`/chat`)
* Login and registration (`/login`)
* Visit statistics for a signed-in administrator (`/stats`)
* Gallery administration for a signed-in administrator (`/admin`)
* Not found (custom `404` page)

English and Russian come from `next-i18next`. Catalogue pages load content from the REST API in the browser after the static shell is shown. For search engines, Playwright writes full HTML snapshots to `/var/www/derf-prerender` during deploy; nginx can serve those files before proxying to Next.js (see `deploy/derf-tls-prerender.locations.conf`). Content is stored in the database and requested with the page locale.

The forum and chat screens call the existing APIs (`/api/v1/forum`, `/api/v1/chat/messages/{room}`, and `WS /api/v1/ws/{room}`). Login uses `/api/v1/auth/register`, `/api/v1/auth/login`, and `/api/v1/auth/me` through `AuthContext`.

The brand kit and copy pack for the official accounts live in `brand/`. That pack does not post anything.

<<<<<<< HEAD
Rendered concert short clips are published with the MCP tools in `docs/short-clips-publish.md`. Those tools call `upload-short` and do not drive a browser.
=======
Concert short clips are cut from `tools/short-clips/` with a `clip-set.yaml` recipe. Operator recordings, preview frames, rendered MP4s, and `captions.json` stay in `/tmp/derf-short-clips/` or another workspace named by `SHORT_CLIPS_ROOT`.
>>>>>>> ec4e8de8 (Add a clip-set pipeline that fetches, previews, renders, and captions concert shorts.)

---

## Architecture

```
Browser
    ↓
Nginx
    ├─ /            → prerender HTML if present, else Next.js on 127.0.0.1:3000
    ├─ /api/        → FastAPI on 127.0.0.1:8000
    ├─ /api/v1/ws/  → FastAPI websocket (same process)
    ├─ /media       → Next.js gallery (default English locale)
    ├─ /media/<file> → files under MEDIA_ROOT
    ├─ /assets/<file> → pictures under frontend/public
    └─ www.derfband.com → 301 to the matching https://derfband.com URL
            ↓
        PostgreSQL
```

Chat connections live in a process-local dictionary in `backend/app/api/v1/chat.py`. The backend does not use `REDIS_URL`.

---

## Tech Stack

### Backend

* FastAPI
* SQLModel
* PostgreSQL (asyncpg)
* Pydantic
* WebSockets

### Frontend

* Next.js 13 Pages Router (`frontend/src/pages/*.js`)
* JavaScript
* React (`useState` / `useEffect`)
* axios
* Tailwind CSS
* next-i18next

### Infrastructure

* Nginx
* systemd
* Certbot (Let's Encrypt SSL)

---

## Deployment (derfband.com)

The live site is `/var/www/derf-site` on the same VPS as the VPN. Two systemd units, both bound to localhost, run it as user `derf`:

* `derf-frontend` — `next start` on `127.0.0.1:3000`
* `derf-backend` — uvicorn on `127.0.0.1:8000` (`HOME=/tmp`, because the unit sets `ProtectHome=true`)

Nginx for the site listens only on `127.0.0.1:8443`. Port 443 is the VPN entry and forwards to that nginx. Do not replace this nginx file with a `listen 80` config, and do not restart the VPN service as part of a site update. Public HTML under `location /` is limited to GET and HEAD; `location /api/` also allows OPTIONS for CORS preflight (see `deploy/derf-tls-api.locations.conf`).

A reverse proxy in front of this tree serves the Next.js process, the picture files, and the uploaded media, and sends the API and the websocket to the backend:

* `location /` serves prerender snapshots from `/var/www/derf-prerender` when the merged `deploy/derf-tls-prerender.locations.conf` is present, otherwise proxies to Next.js on port 3000
* `location /api/` proxies to FastAPI on port 8000
* `location /api/v1/ws/` proxies the websocket to FastAPI, with `Upgrade` and `Connection`
* `location = /media` and `location = /media/` proxy to Next.js (English gallery; issue #25)
* `location ^~ /media/` serves uploaded files from `MEDIA_ROOT` (paths with a filename under `/media/…`)
* `location ^~ /assets/` serves pictures from `frontend/public` (gallery, press, song, and concert images)
* `www.derfband.com` redirects to the matching `https://derfband.com` URL

`deploy/derf-tls-media.locations.conf`, `deploy/derf-tls-assets.locations.conf`, `deploy/derf-tls-api.locations.conf`, `deploy/derf-tls-ws.locations.conf`, `deploy/derf-tls-www.server.conf`, `deploy/derf-tls-en-gb-redirect.conf`, and `deploy/derf-tls-prerender.locations.conf` are merge snippets for the live `derf-tls` file. `frontend/nginx.conf` mirrors them as a `listen 80` example. None of these snippets is applied by `deploy/derfband.sh`.

### One-time nginx merge for prerender HTML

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

Publish from the machine whose SSH config has a host named `vps` (user `distort`, port 2234). The script is not inside the checkout it updates, so copy it to `/tmp` first:

```bash
scp deploy/derfband.sh deploy/prerender-node.sh vps:/tmp/
ssh vps 'sudo CONFIRM=1 bash /tmp/derfband.sh'
```

Push to GitHub `main` first. The script checks out that branch on the server and does not upload the local working tree. If the server is already on that commit, it exits without a restart.

The script builds the frontend under `/var/tmp` with `NEXT_PUBLIC_API_URL=https://derfband.com` while the current site keeps serving, then fast-forwards the checkout and switches those two units to the new build. When `frontend/scripts/prerender.mjs` is present, `deploy/prerender-job.sh` refreshes HTML snapshots under `/var/www/derf-prerender` (set `SKIP_PRERENDER=1` to skip, `PRERENDER_MODE=foreground` to block until snapshots finish, default is background; tune `PRERENDER_CONCURRENCY`, log in `/var/log/derf-prerender.log`). Incremental runs always re-render locale hub pages for the new build and skip unchanged catalogue detail URLs when `backend/catalog` is unchanged. Playwright requires Node.js 20 or newer; if the default `node` on the server is older (for example Node 18), install Node 20 (NodeSource `node20` or similar) so `deploy/derfband.sh` can pick it for the prerender step. Override with `PRERENDER_NODE=/path/to/node20` if needed. Browser install errors are printed when prerender cannot run; the live Next.js deploy still completes. Only one deploy may run at a time (`flock` on `/run/lock/derfband-deploy.lock`); the lock file is removed on exit. Frontend dependencies are installed with `npm ci` from `frontend/package-lock.json`. `frontend/node_modules` is not part of the repository. On startup the backend inserts seed rows that are not already in the database. The unit files under `systemd/` match the running services; the script does not copy them into `/etc/systemd`.

---

## Local run

Backend, from `backend/` after a virtualenv and `.env` (see `backend/app/README_BACKEND.md`):

```bash
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Frontend, from `frontend/`:

```bash
npm ci
NEXT_PUBLIC_API_URL=http://localhost:8000 npm run dev
```

Production-like build and optional prerender (needs Chromium via Playwright and a running API on port 8000):

```bash
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000 npm run build
PRERENDER_API_URL=http://127.0.0.1:8000 npm run prerender -- --base http://127.0.0.1:3000 --out ./prerender
```

`prebuild` writes `public/robots.txt` and `public/sitemap.xml` from `backend/catalog/`. The Next.js development server listens on port 3000 and calls the API at `NEXT_PUBLIC_API_URL`.

---

## API Overview

### Authentication

* `POST /api/v1/auth/login`
* `POST /api/v1/auth/register`

### Content

* `GET /api/v1/content/releases`
* `POST /api/v1/content/releases` (authenticated admin)
* `GET /api/v1/content/press`
* `GET /api/v1/content/links`
* `GET /api/v1/content/settings`
* `GET /api/v1/content/home`
* `GET /api/v1/events`
* `POST /api/v1/events/bulk-add` (authenticated admin)
* `GET /api/v1/media/list`

### Uploads

* `POST /api/v1/media/upload` (authenticated admin)

### Real-time Chat

* `WS /api/v1/ws/{room}?token=<access_token>` (merge `deploy/derf-tls-ws.locations.conf` on the live host so nginx proxies the upgrade)

---

## Media Storage

Uploaded files are stored at the `MEDIA_ROOT` value in the server's `backend/.env`.

Accessible via:

```
/media/<filename>
```

Nginx serves that path from `MEDIA_ROOT`. FastAPI also mounts the same directory at `/media` for a process that is reached without nginx.

---

## Architectural Notes

* Content is localization-ready (translations stored in the database)
* The backend acts as a headless CMS for the Next.js pages
* Chat sockets are held in the backend process; a second worker would not share them

---

## Security Considerations

* JWT authentication
* File upload validation and sanitization
* Reverse proxy isolation (Nginx)
* Recommended: rate limiting and request validation

---

## License

Private / Internal Use

---

## Short-clip upload

`tools/upload-short` uploads one vertical MP4 to YouTube Shorts, VK Clips, Instagram Reels, or TikTok. Secret names and the caption schema are in `tools/upload_short/README.md`.

Cursor and ticket-runner agent skills: [brand/AGENT-SKILLS-ROADMAP.md](brand/AGENT-SKILLS-ROADMAP.md).

## CI

GitHub Actions workflow runs on every push and pull request:

- backend tests (`pytest`)
- backend smoke checks (`python smoke_test.py`)
- frontend tests (`npm run test:coverage`)
- frontend production build (`npm run build`)
- short-clip tests (`pytest` in `tools/short-clips`)

Frontend CI installs with `npm ci` from `frontend/package-lock.json`.
