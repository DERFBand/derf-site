# Repository layout (product roots)

This map is the canonical reference for **where code belongs** in derf-site. Audits (`derf-issue-audit`, angle group **DS**) and new features should align with it. Operator workspaces (`/tmp/derf-short-clips/`, render caches) stay **off** the repository unless a ticket documents committed ops data.

## Top-level trees

| Path | Role | Runtime on derfband.com? |
| --- | --- | --- |
| `backend/app/` | FastAPI application (public + admin API, WebSockets) | Yes (`:8000`) |
| `backend/catalog/` | JSON bootstrap source for PostgreSQL seed | Indirect (seed/import) |
| `backend/tests/` | API and integration pytest | CI only |
| `frontend/src/` | Next.js Pages Router UI (`pages/`, `components/`, `lib/`) | Yes (`:3000`) |
| `deploy/`, `systemd/` | nginx snippets, deploy script, units | Host only |
| `scripts/` | CI helpers, catalog parity, `derf-audit/` proof entrypoints | CI / operator |
| `tools/<name>/` | Standalone Python CLIs and MCP servers (no import from `app`) | No |
| `brand/` | Copy, images, promo drafts, **shorts selection policy** | No |
| `agents/` | GitHub/ticket automation bots | No |
| `docs/` | Operator and agent documentation | No |

Do not add product logic under `.tmp/`, `frontend/.next/`, or `**/__pycache__/`.

## Backend layering

```
backend/app/
  api/v1/          HTTP routers (thin)
  catalog_admin/   Catalogue writes + bootstrap (preferred over growing crud)
  core/            config, security
  db/              session, SQLModel helpers
  crud.py          Legacy/shared persistence; bootstrap entry is seed → bootstrap, not crud
```

Public catalogue reseed: `app.catalog_admin.seed.seed_default_content` → `apply_catalog_bootstrap()` (see lessons in `derf-issue-learn`).

## Frontend layering

```
frontend/src/
  pages/       Route files only; wire data hooks and layout
  components/  Reusable UI
  lib/         API clients, catalog hooks (`useLocalizedCatalog`, prerender helpers)
  context/     Auth and site settings
  __tests__/   Jest tests (mirror behaviour under test, not private modules)
```

## Concert short clips (three names, three jobs)

The import name `short_clips` appears in **three** places. They are **not** interchangeable; set `PYTHONPATH` / working directory per task.

| Location | Python package | Responsibility |
| --- | --- | --- |
| `brand/short-clips/` | `short_clips` (selection) | Policy YAML, setlist offsets, `plan_clip_set`, energy/hook search. Entry: `brand/short-clips/short-clips` wrapper. Tests: `backend/tests/test_short_clip_selection.py` (cwd + `sys.path` → this tree). |
| `tools/short-clips/` | `short_clips` (render) | Download, preview, render MP4, captions from `clip-set.yaml`. Tests: `cd tools/short-clips && pytest`. |
| `tools/short_clips/` | `tools.short_clips` | Publish MCP: pending clips, `upload-short`, verify. Tests: `backend/tests/test_short_clips_publish.py`. |

Pipeline order: **selection** (`brand/`) → operator-edited `clip-set.yaml` → **render** (`tools/short-clips/`) → **publish** (`tools/short_clips/` + `tools/upload_short/`). Details: `brand/short-clips/CLIP-SELECTION.md`, `tools/short-clips/README.md`, `docs/short-clips-publish.md`.

### Committed ops data under `brand/short-clips/`

Files such as `ledger.jsonl`, `rejected-clips.jsonl`, `sources.generated.yaml`, and schedules are **operator state** for the shorts pipeline, not site runtime. Prefer regenerating or keeping them in `SHORT_CLIPS_ROOT` when a ticket allows; if they remain in git, skills (`derf-short-publish`) define approval and wave guards.

### `bootstrap_pyc.py`

`brand/short-clips/short_clips/bootstrap_pyc.py` loads modules that still exist only as `.pyc` in `__pycache__`. **Technical debt:** restore `.py` sources or fold into the render/selection split above; do not add new bytecode-only modules.

## Other `tools/` packages

| Path | Purpose |
| --- | --- |
| `tools/upload_short/` | Platform upload helpers (YouTube, TikTok, VK) |
| `tools/vk_promo/` | VK promo compose helpers |
| `tools/mcp/` | MCP wiring for agents |

`tools/` must **not** import `app.*`. The backend may import `tools.*` only from **tests** or documented scripts, not from request handlers.

## Brand kit

`brand/copy/`, `brand/images/`, `brand/facts.md` — external account copy. `brand/promo/` — drafts and scripts for VK/concert promo (human approval before publish). See `brand/README.md`.

## Related docs

- Root overview: `README.md`
- Catalogue admin HTTP: `backend/docs/catalog-admin-api.md`
- Catalogue JSON: `backend/catalog/README.md`
- Frontend: `frontend/README_FRONTEND.md`