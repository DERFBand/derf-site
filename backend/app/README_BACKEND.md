# D.E.R.F. Backend

The running site is `/var/www/derf-site` on derfband.com. Update it with the `scp` and `ssh` commands in the repository README. Do not run this file on that server. The steps below are for a local backend only.

1. Put the backend in a working directory.
2. Create Python venv and install requirements:
   python3 -m venv venv
   source venv/bin/activate
   pip install -r requirements.txt

3. Create .env from .env.example and fill values.
4. Create Postgres DB and user, then initialize tables:
   python -c "from app.db.session import init_db; import asyncio; asyncio.run(init_db())"

5. Public catalogue rows (gallery, songs, concerts, and similar) live in `catalog/*.json`; seeding loads them via `app/catalog_loader.py`. See `catalog/README.md`.

6. On the local machine, start uvicorn for a test:
   uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 4

7. On the local machine, a reverse proxy serves the Next.js site on `/` (port 3000), proxies `/api/` and `/api/v1/ws/` to this process, sends the English gallery at `/media` to Next.js, serves uploaded files at `/media/<name>` from `MEDIA_ROOT`, and serves pictures at `/assets/<name>` from `frontend/public`. See `frontend/nginx.conf`, `deploy/derf-tls-media.locations.conf`, `deploy/derf-tls-assets.locations.conf`, `deploy/derf-tls-ws.locations.conf`, and `deploy/derf-tls-www.server.conf`. `www.derfband.com` redirects to the matching `https://derfband.com` URL. Do not install a `listen 80` server on derfband.com.
