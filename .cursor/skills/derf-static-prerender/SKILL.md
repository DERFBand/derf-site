---
name: derf-static-prerender
description: >-
  Next.js static export vs runtime API: live site loads content via API;
  crawlers get full HTML from prerender snapshots on deploy. Forum stays
  client-only. Acceptance for issues 298+ style work.
---

# Static export and prerender

## Product model

| Layer | Behaviour |
| --- | --- |
| **Browser** | Static shell plus build-time props for first paint; `useLocalizedCatalog` always revalidates from `/api/v1/*` after load so admin edits apply without redeploy. |
| **Crawlers / no-JS** | Full HTML from **prerender** snapshots in `/var/www/derf-prerender`, served by nginx before Next proxy when `deploy/derf-tls-prerender.locations.conf` is merged on host. |
| **Forum** | **Client-only** — do not promise SSR/prerender for forum threads in issues unless explicitly scoped. |

This is **not** «pure static site with no API» and **not** full Next SSR for every page.

## Build and deploy

- `frontend/scripts/prerender.mjs` (when present) runs during `deploy/derfband.sh` unless `SKIP_PRERENDER=1`.
- Playwright (or project script) waits for data-ready signals (e.g. `usePrerenderReady`) before snapshot.
- SEO-critical pages: initial render must include real titles and body text from **`getStaticProps`** / prerender pass — lessons #78, #81.

## nginx

- Snippet: `deploy/derf-tls-prerender.locations.conf` — manual merge on production; not applied automatically by deploy script.
- `frontend/nginx.conf` mirrors snippets for local `listen 80` examples.

## Issue acceptance (template)

When implementing a prerender/export issue:

- [ ] Document which routes get snapshots vs API-only.
- [ ] Forum excluded unless issue says otherwise.
- [ ] Test: view-source / `curl` prerender path shows content, not «Loading…».
- [ ] Deploy docs mention `SKIP_PRERENDER` when debugging.
- [ ] No mixing terminology: «SSR» only where Next actually server-renders.

## Related

- `derf-seo-identity` — meta and external catalogues.
- `derf-catalog-seed` — data prerender must reflect after reseed.