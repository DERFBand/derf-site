# Unified catalogue admin API

Superuser JWT required for all routes under `/api/v1/admin/catalog`.

## Resources

| Path segment | Entity |
|--------------|--------|
| `events` | Concerts (`Event` + translations) |
| `songs` | Song catalogue |
| `releases` | Singles (`Release` + translations + streaming links) |
| `press` | Press items + translations |
| `media` | Gallery rows (JSON body; file upload stays on `POST /api/v1/media/upload`) |
| `site-links` | Footer links |
| `site-settings` | Localized site strings |

## CRUD

- `GET /api/v1/admin/catalog/resources` — list resource names
- `GET /api/v1/admin/catalog/{resource}` — list rows (admin shape, all languages)
- `POST /api/v1/admin/catalog/{resource}` — create or upsert by natural key (slug, URL, …)
- `GET /api/v1/admin/catalog/{resource}/{id}`
- `PATCH /api/v1/admin/catalog/{resource}/{id}` — partial update
- `DELETE /api/v1/admin/catalog/{resource}/{id}`
- `POST /api/v1/admin/catalog/import` — reload from `backend/catalog/*.json` (bootstrap)

## Data flow

1. **Runtime edits** — admin API → `app/catalog_admin/service.py` → PostgreSQL.
2. **Bootstrap** — same service, fed from JSON via `apply_catalog_bootstrap()` on startup and import.
3. **Public read API** — unchanged (`/api/v1/events`, `/api/v1/content/*`, `/api/v1/media/list`).

Legacy routes (`POST /api/v1/events/bulk-add`, `POST /api/v1/content/releases`, media upload/patch) call the same service layer.

User accounts (list, active flag, superuser) are documented in [users-admin-api.md](users-admin-api.md). The site UI at `/admin` exposes photos, catalogue JSON CRUD, and users for superusers.