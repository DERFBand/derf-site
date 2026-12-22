# Site catalogue data

JSON files here are the source of truth for seeded public content (gallery,
releases, songs, concerts, press, footer links, and site settings). The API
seeding logic lives in `app/crud.py` and loads these files through
`app/catalog_loader.py`.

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
| `constants.json` | Streaming URLs, link labels, recording credits |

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