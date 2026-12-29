# D.E.R.F. — Official Website

The official website of the band D.E.R.F. The repository is one tree: a FastAPI backend in `backend/`, a Next.js frontend in `frontend/`, systemd unit files, nginx location snippets, and a deploy script used on the production host.

Live site: [https://derfband.com](https://derfband.com)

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

English and Russian come from `next-i18next`. Catalogue pages load content from the REST API in the browser after the static shell is shown. For search engines, the build can write full HTML snapshots with Playwright; nginx may serve those files before proxying to Next.js (snippets under `deploy/`). Content is stored in PostgreSQL and requested with the page locale.

The forum and chat screens call the existing APIs (`/api/v1/forum`, `/api/v1/chat/messages/{room}`, and `WS /api/v1/ws/{room}`). Login uses `/api/v1/auth/register`, `/api/v1/auth/login`, and `/api/v1/auth/me` through `AuthContext`.

The brand kit and copy pack for the official accounts live in `brand/`. That pack does not post anything.

Where each tree belongs is documented in [`docs/REPO_LAYOUT.md`](docs/REPO_LAYOUT.md).

Concert short clips: selection in `brand/short-clips/`, rendering in `tools/short-clips/`, publishing via `tools/short_clips/` (see REPO_LAYOUT). Recordings, preview frames, rendered MP4s, and `captions.json` stay in `/tmp/derf-short-clips/` or another workspace named by `SHORT_CLIPS_ROOT`. Finished sets are published with the MCP tools in `docs/short-clips-publish.md`; those tools call `upload-short` and do not drive a browser.

---

## Architecture

```
Browser
    ↓
Reverse proxy (nginx)
    ├─ /            → static prerender HTML when present, else Next.js (:3000)
    ├─ /api/        → FastAPI (:8000)
    ├─ /api/v1/ws/  → FastAPI websocket (same process)
    ├─ /media       → Next.js gallery (default English locale)
    ├─ /media/<file> → uploaded files (MEDIA_ROOT)
    ├─ /assets/<file> → pictures under frontend/public
    └─ www.derfband.com → 301 to the matching https://derfband.com URL
            ↓
        PostgreSQL
```

Chat connections live in a process-local dictionary in `backend/app/api/v1/chat.py`. The backend does not use `REDIS_URL`.

Example nginx routing for local or production setups: `frontend/nginx.conf` and the `deploy/derf-tls-*.conf` merge snippets.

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

### Tooling and CI

* GitHub Actions (backend and frontend tests, production build, short-clip tests)
* Playwright (optional HTML prerender for SEO)
* Nginx, systemd, and Let's Encrypt on the production host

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

* `WS /api/v1/ws/{room}?token=<access_token>`

---

## Media Storage

Uploaded files are stored at the `MEDIA_ROOT` value in `backend/.env`.

They are exposed at `/media/<filename>`. In production, nginx serves that path from disk; FastAPI also mounts the same directory for processes reached without nginx.

---

## Production deployment

On-host layout, nginx merge snippets, `deploy/derfband.sh` behaviour, and verification scripts are in **`deploy/RUNBOOK-PROD.md`**. Remote publish from an operator machine is only in **`.cursor/skills/derf-deploy-prod/SKILL.md`** (not SSH credentials in git).

---

## Architectural Notes

* Content is localization-ready (translations stored in the database)
* The backend acts as a headless CMS for the Next.js pages
* Chat sockets are held in the backend process; a second worker would not share them

---

## Security Considerations

* JWT authentication
* File upload validation and sanitization
* Reverse proxy isolation (nginx)
* Recommended: rate limiting and request validation

---

## Short-clip upload

`tools/upload-short` uploads one vertical MP4 to YouTube Shorts, VK Clips, Instagram Reels, or TikTok. Secret names and the caption schema are in `tools/upload_short/README.md`.

Cursor and ticket-runner agent skills: [brand/AGENT-SKILLS-ROADMAP.md](brand/AGENT-SKILLS-ROADMAP.md).

---

## CI

GitHub Actions workflow runs on every push and pull request:

- backend tests (`pytest`)
- backend smoke checks (`python smoke_test.py`)
- frontend tests (`npm run test:coverage`)
- frontend production build (`npm run build`)
- short-clip tests (`pytest` in `tools/short-clips`)

Frontend CI installs with `npm ci` from `frontend/package-lock.json`.

---

## License

[GNU General Public License v3.0](LICENSE) (GPL-3.0).
