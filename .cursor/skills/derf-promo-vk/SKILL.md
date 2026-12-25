---
name: derf-promo-vk
description: >-
  Concert and campaign promo on VK (wall posts, scheduled posts, clips vs wall,
  DMs). Separate from derf-short-publish daily Shorts. Gated publish; calendar
  from brand/promo. Telegram pin and stories are off-site tasks noted in chat.
---

# VK promo (not daily Shorts)

Use for **nearby concerts**, recap posts (Свежесть), UMF/Garage reminders, DM invites, and wall campaigns. Daily vertical Shorts follow `.cursor/skills/derf-short-publish/SKILL.md`.

## Before you touch VK

1. Read `brand/promo/VK-PROMO-PLAYBOOK.md` and the active campaign files (`december-2026-reminders.md`, `december-2026-scheduled-posts.md`, `assets/*-caption.txt`, `svezhest-2026/` when relevant).
2. Read promo lessons in `.cursor/skills/derf-issue-learn/lessons.md` (dates vs concert day, «согласовано», recap caption shape).
3. For API/DM tools: `brand/promo/vk-agent-access.md`, `brand/promo/VK-DM-INVITE.md`, `tools/vk_promo/README.md`, `brand/promo/scripts/derf-vk-promo-mcp.sh`.

## Hard gates

- **No publish** on @derfmusic until the owner writes **«согласовано»** on the **exact** Russian caption in chat. Urgent «исправить» / «добавить видео» is not first-publish approval.
- Show the full draft in chat (and the repo caption file) before queueing schedule or clicking «Опубликовать».
- After the owner edits live on VK, the **wall is canonical** — do not overwrite with repo text unless asked to sync from VK.
- Do not post Russian promo text to Mattermost/GitLab from the agent without the owner’s separate approval rule (user preference).

## Clip vs wall post

| Artifact | Typical use |
| --- | --- |
| **VK clip** (`shortVideo`, `wallpost=0`) | Short vertical promo; URL works; may be absent from wall and `video.get` on the group |
| **Wall post** | Recap, афиша, several `vkvideo.ru` attachments, scheduled T−3 / T−1 |

Low clip views without a wall promo post are expected. Do not flip `wallpost` without owner decision.

## Browser automation

- **Background only:** `brand/promo/scripts/safari-bg-tab.applescript`, `safari-bg-run-js.py`, `vk-bg-*` JS under `tools/upload_short/` or promo scripts. No foreground Safari or Computer Use while the owner is working (same bar as shorts).
- Scheduled compose: fresh composer (`vkDismissComposer`); abort unless `label-match=true` and the expected attachment count (e.g. eight Свежесть videos — count «Удалить» in composer).

## Calendar

Publish **datetime** must match `december-2026-reminders.md` (example: UMF concert **30.12**; first UMF VK post **28.12 12:00** «через два дня» after Garage day; **26.12** Garage T−1 «завтра» — never «через три дня» on 26.12).

## Off-site (note in report, not this skill’s publish path)

- Telegram reminders and story duplicates
- Pin posts on Telegram/VK
- KudaGo / 2GIS / Яндекс — see reminders table; usually human or partner action

## Repo vs live

- Files under `brand/promo/` are **drafts**. Commit caption/schedule updates when the issue asks; they do not replace **«согласовано»** for live publish.
- Platform-only outcomes: end with URLs + `.cursor/skills/derf-issue-learn/inbox/issue-<n>.md`, often `NO_PULL_REQUEST` per lessons #89–99.

## Report

URLs of published or scheduled posts, screenshot or composer state if blocked, and whether Telegram/story follow-ups are still due.