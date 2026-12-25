---
name: derf-youtube-channel-ops
description: >-
  YouTube channel customization and long-form ops (banner, avatar, archive upload
  from VK). Not derf-short-publish daily Shorts. Studio vs Data API; no duplicate
  long-form of the same Short MP4.
---

# YouTube channel operations

Separate from **one Short per daily anchor** (`.cursor/skills/derf-short-publish`).

## Scope

- Channel branding: banner, avatar, trailer, sections.
- **Long-form** uploads: concert archives, Свежесть full sets, migrations from VK (#90).
- Title/description/chapters at scale — prefer batch scripts in `brand/promo/svezhest-2026/` when listed.

## API vs Studio

| Task | Prefer |
| --- | --- |
| Daily Short | `upload-short --platform youtube` once per anchor |
| Thumbnail after Short upload | API `thumbnails.set` after processing |
| Channel art / policy UI | **YouTube Studio** (no full API equivalent) |
| Bulk archive upload | API or Studio per issue; watch **quota** |

## Duplicates

- **Never** upload the same daily Short MP4 again as a normal «Видео» — duplicates channel feed (lesson 2026-12-24).
- Long-form archive is a **different** file/intent than the daily vertical cut.

## Processing vs Checks

- **Processing** — transcode state after upload.
- **Checks** — copyright, monetization — can block visibility; report state in inbox, do not assume public.

## Credentials

- `tools/upload_short/README.md` — OAuth refresh token in `~/.config/derf/upload-short.env`.
- Setup: `derf-secrets-oauth`.

## Deliverable

Video/channel URLs, processing status. Repo changes only when issue asks (chapters file, description template). Platform-only → `derf-platform-worker` / `NO_PULL_REQUEST`.