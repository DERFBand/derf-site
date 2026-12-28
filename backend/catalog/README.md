# Site catalogue data

JSON files here are the **bootstrap snapshot** for empty databases and CI.
Runtime edits go through **`/api/v1/admin/catalog`** (superuser); the same
`app/catalog_admin` upserts power startup seed and `POST .../catalog/import`.
`app.catalog_admin.seed.seed_default_content` delegates to `apply_catalog_bootstrap()`.
See `backend/docs/catalog-admin-api.md`.

| File | Contents |
|------|----------|
| `media.json` | Gallery photos and videos (titles, captions, URLs) |
| `releases.json` | Singles / releases with per-language descriptions |
| `songs.json` | Song catalogue rows |
| `events.json` | Concerts with per-language translations |
| `press.json` | Press and archive entries |
| `archive_press_urls.json` | Legacy press URLs removed on re-seed |
| `site_links.json` | Official links in the footer |
| `site_settings.json` | Site name, title suffixes, descriptions |
| `constants.json` | Streaming URLs, link labels, recording credits, `release_new_max_age_days` |

After editing JSON, re-run seeding (deploy or `seed_default_data.py`) so the
database picks up changes. Tests in `tests/test_seeded_content_api.py` assert
counts and key fields against this data.

The former `media_seed.py` and inline seeds in `crud.py` were removed after
this JSON layout landed.

## Data safety on re-seed

Seeding **upserts** catalogue rows (match by slug, URL, or concert day). It does
**not** delete gallery items that are missing from `media.json`; only explicit
cleanup runs (duplicate concerts on the same day, legacy video-archive press
rows, logo placeholder media, obsolete site-title settings).

Before deploy, run:

```bash
cd backend
python scripts/verify_catalog_parity.py   # JSON == last Python seeds (eb64736c)
PYTHONPATH=. python scripts/catalog_fingerprint.py  # counts + media URL hash
```

`golden_fingerprint.json` holds the expected post-seed counts for CI and prod
checks (528 media rows, 93 videos, 80 VK videos, 20 concerts).

## Home featured media

The homepage featured strip (`/api/v1/content/home` and `/api/v1/media/list?
featured_only=true`) does **not** follow `is_featured` when a recent past concert
qualifies:

1. Take past, non-cancelled events within **120 days** (`HOME_FEATURED_GIG_LOOKBACK_DAYS`
   in `app/home_featured_media.py`), newest first.
2. Keep only rows that have an `image_url` or `source_url` in `events.json`.
3. For the first qualifying gig, include gallery items whose URL/thumbnail matches
   the event image, whose VK id matches the event source link, or whose title
   contains the concert date (`YYYY-MM-DD`).
4. If nothing matches, fall back to catalogue rows with `is_featured: true`
   (manual override for older gigs).

After re-seed, no JSON edit is required when a new concert lands: add the event
row and gallery entries, and the home strip picks them up automatically until
the lookback window passes.

## Home latest release

`/api/v1/content/home` sets `latest_release` only when the newest catalogue
release (by `release_date`) falls within **`release_new_max_age_days`** in
`constants.json` (default **90**, about three months). Older releases stay on
`/api/v1/content/releases`; the homepage omits the «latest release» card and
on-site player when nothing qualifies.

## Adding the next concert

Add a row to `events.json` with `start_at` as naive Europe/Moscow wall time,
`ticket_url` / `source_url` when you have them, and `translations` for `en`,
`ru`, `de`, and `fr`. Re-run seeding so `/api/v1/content/home` lists the show
in `next_event`. When catalog admin (issue #249) is live, prefer that UI over
hand-editing JSON.
