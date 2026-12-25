# VK promo playbook

Companion to `.cursor/skills/derf-promo-vk/SKILL.md`.

## Workflow

1. **Draft** — edit `brand/promo/assets/*-caption.txt` or campaign markdown; match facts to `backend/catalog/events.json` / site `/shows/<id>`.
2. **Preview in chat** — full Russian text; for multi-video recaps list attachment IDs or URLs.
3. **Owner «согласовано»** — exact string on that text.
4. **Compose in background Safari** — one campaign at a time; dismiss stale composer tabs.
5. **Publish or schedule** — record URL and time in inbox note; update `december-2026-scheduled-posts.md` if the issue tracks schedule.

## Recap posts (many videos attached)

- Do not list every song title, playlist links, or «поделитесь» when the media is the story.
- One thanks + crowd line (подпевали, танцевали); skip long venue essays.
- Bridge to **upcoming gigs**; drop duplicate December copy already on the wall.
- Keep «два концерта» blocks factual; short closer beats a second persuasion paragraph.

## Свежесть Фест 2026-12-19

- Eight official clips: `vkvideo.ru/video-211531138_456239198` … `456239206`.
- Playlist URL alone is not enough — attach each video or verify count in composer.

## Tools

| Need | Path |
| --- | --- |
| DM invite campaign | `brand/promo/VK-DM-INVITE.md`, `vk-dm-invite.py`, MCP `tools/vk_promo` |
| Session / token | `brand/promo/scripts/vk-export-safari-session.py`, `vk_promo_refresh_user_token` |
| Batch title/description edit | `brand/promo/svezhest-2026/vk_batch_edit_safari.py` |
| Background JS | `brand/promo/scripts/safari-bg-run-js.py` |

## Not in this playbook

- Daily Shorts ledger, `propose-daily`, TikTok Studio — `derf-short-publish`
- nginx, deploy, site HTML — `derf-deploy-prod` / `derf-static-prerender`