---
name: derf-seo-identity
description: >-
  D.E.R.F. SEO and external identity catalogues. Split repo work (meta, JSON-LD,
  sitemap, on-site copy) from manual MusicBrainz/Discogs edits. Do not promise
  Wikidata restoration without notability review.
---

# SEO and external identity

## Two zones

| Zone | Where work happens |
| --- | --- |
| **Repository** | Next.js pages, `getStaticProps` / prerender HTML, `brand/`, catalog text, analytics, `public/` assets |
| **Manual platforms** | MusicBrainz, Discogs, Google Search Console, VK/YouTube descriptions (often `derf-promo-vk` / channel ops) |

Do not open a PR that only documents «please edit MusicBrainz» unless the issue asks for **in-repo** facts files or links.

## On-site (repo)

- Crawlable HTML: lessons **#78**, **#81** — data in `getStaticProps` / prerender path; no loading-only shell for SEO-critical pages; `useRouter` not in social preview components used at build time.
- Static export + API runtime: see `derf-static-prerender` — crawlers get full HTML snapshots; live site may still hydrate from API.
- Canonical URLs and locales: match existing `next-i18next` patterns; British English on site.

## External catalogues

- **MusicBrainz** and **Discogs** — maintain artist/release entries per issue; cite stable IDs in `brand/facts.md` (or issue comment) when added.
- **Wikidata** — if an item was **removed**, do **not** promise recreation in an issue/PR without a notability plan and owner approval. Document «manual / blocked» in inbox, not a stub PR.
- Site footer / `site_links.json` — in-repo when the issue is «show official links».

## Issues band (#76–#200 area)

- Read the specific issue for scope (one catalogue vs sitewide meta).
- Grep `lessons.md` for album rename (#28), locale (#18), duplicate `source_url` (#32, PR #252) when SEO touches events/media URLs.

## Verification

- Local: frontend tests, `curl` public pages, view-source on prerender path when changed.
- Prod: after deploy, spot-check `https://derfband.com` title/description; optional Search Console (owner).

## Report

List what changed in git vs what remains manual (with links). Platform-only: `NO_PULL_REQUEST` + inbox.