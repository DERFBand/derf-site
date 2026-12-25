---
name: derf-catalog-seed
description: >-
  Edit and reseed backend/catalog JSON (events, media, songs). Checklist before
  deploy: duplicate source_url, locales, album keys, golden_fingerprint. Lessons
  #18, #28, #32, PR #252.
---

# Catalogue seed and reseed

Canonical data: `backend/catalog/*.json`. Runtime also uses admin API (`backend/docs/catalog-admin-api.md`); seeding upserts on deploy/startup.

## Read first

- `backend/catalog/README.md` — files, safety, home featured rules, fingerprint.
- `.cursor/skills/derf-issue-learn/lessons.md` — reseed matching rules.

## Editing checklist

1. **Locales** — store only the requested language text; no silent fallback from another language (issue #18).
2. **Photo albums** — rename: update seed title, `PHOTO_ALBUM_TRANSLATIONS`, and `LEGACY_PHOTO_ALBUM_TITLE_TO_KEY` together (#28).
3. **Events `source_url`** — duplicate URL in seed list: match only when URL appears **exactly once** in the seed list (#32). Two concerts same URL different days: match URL + **calendar day** (#252). Moved date: update existing row when title matches.
4. **Media** — reseed does not delete gallery rows missing from JSON; explicit cleanup only per README.
5. **Constants** — `release_new_max_age_days`, streaming URLs in `constants.json`.

## Before PR / deploy

```bash
cd backend
python scripts/verify_catalog_parity.py
PYTHONPATH=. python scripts/catalog_fingerprint.py
pytest tests/test_seeded_content_api.py -q
```

After deploy (or when prod catalogue changed): `deploy/verify-prod-catalog.sh` if present on the branch — compares public API counts to `golden_fingerprint.json`.

## Audit

When touching `upsert_event` or `events.json`, `derf-issue-audit` should grep duplicate `source_url` in seed JSON.

## Do not

- Hand-edit production DB without issue scope and owner intent.
- Reseed from an agent branch with a stale `deploy/derfband.sh` (see `derf-deploy-prod`).