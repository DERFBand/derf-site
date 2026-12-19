# D.E.R.F. — Official Website (Fullstack Platform)

A production-grade fullstack platform for the official website of the band D.E.R.F.

This project includes a high-performance backend (FastAPI), a modern frontend (Next.js), PostgreSQL database, real-time features, and a fully localized content system.

---

## 🚀 Features

* 🌍 Full internationalization (i18n, database-driven)
* 📰 News and announcements
* 🎵 Music releases and discography
* 📅 Concerts and events
* 🖼 Media gallery (photos & videos)
* 💬 Real-time chat (WebSocket)
* 🧵 Forum / discussions
* 👤 User accounts and profiles
* 🔐 JWT-based authentication
* 📂 Local file storage (no S3 dependency)
* ⚡ Fully asynchronous backend

---

## 🏗 Architecture

```
Next.js (Frontend)
        ↓
FastAPI (Backend)
        ↓
PostgreSQL + Redis
        ↓
Local file storage (MEDIA_ROOT)
```

---

## 📦 Tech Stack

### Backend

* FastAPI
* SQLModel
* PostgreSQL (asyncpg)
* Redis
* Pydantic
* WebSockets

### Frontend

* Next.js (App Router)
* TypeScript
* Tailwind CSS
* React Query
* Zustand

### Infrastructure

* Nginx
* systemd
* Certbot (Let's Encrypt SSL)

---

## ⚙️ Deployment (derfband.com)

The live site is `/var/www/derf-site` on the same VPS as the VPN. Two systemd units, both bound to localhost, run it as user `derf`:

* `derf-frontend` — `next start` on `127.0.0.1:3000`
* `derf-backend` — uvicorn on `127.0.0.1:8000` (`HOME=/tmp`, because the unit sets `ProtectHome=true`)

Nginx for the site listens only on `127.0.0.1:8443`. Port 443 is the VPN entry and forwards to that nginx. Do not replace this nginx file with a `listen 80` config, and do not restart the VPN service as part of a site update. From outside, nginx allows only GET and HEAD.

Publish from the machine whose SSH config has a host named `vps` (user `distort`, port 2234). The script is not inside the checkout it updates, so copy it to `/tmp` first:

```bash
scp deploy/derfband.sh vps:/tmp/derfband.sh
ssh vps 'sudo CONFIRM=1 bash /tmp/derfband.sh'
```

Push to GitHub `main` first. The script checks out that branch on the server and does not upload the local working tree. If the server is already on that commit, it exits without a restart.

The script builds the frontend under `/var/tmp` with `NEXT_PUBLIC_API_URL=https://derfband.com`, then fast-forwards the checkout and restarts those two units. It does not check out `node_modules` or `.next` from git: those trees are committed by mistake and are not the running build. On startup the backend inserts seed rows that are not already in the database. `frontend/nginx.conf` is a port-80 example and is not the live site. The unit files under `systemd/` match the running services; the script does not copy them into `/etc/systemd`.

---

## 📡 API Overview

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

* `WS /api/v1/ws/{room}?token=<access_token>` (the live nginx answers 403 for this path)

---

## 📂 Media Storage

Uploaded files are stored at the `MEDIA_ROOT` value in the server's `backend/.env`.

Accessible via:

```
/media/<filename>
```

---

## 🧠 Architectural Notes

* All content is localization-ready (translations stored in DB)
* Backend acts as a headless CMS
* WebSocket layer supports horizontal scaling via Redis
* Media files can be post-processed (thumbnails, compression)

---

## 🔒 Security Considerations

* JWT authentication
* File upload validation and sanitization
* Reverse proxy isolation (Nginx)
* Recommended: rate limiting & request validation

---

## 📈 Scaling Strategy

* Add CDN for static/media content
* Move Redis to a dedicated instance
* Run multiple backend workers behind Nginx

---

## 🛠 Roadmap

* Admin panel (content management UI)
* Notification system
* Email integration
* SEO optimization

---

## 📄 License

Private / Internal Use

---

## ✅ CI

GitHub Actions workflow runs on every push and pull request:

- backend tests (`pytest`)
- backend smoke checks (`python smoke_test.py`)
- frontend production build (`npm run build`)
