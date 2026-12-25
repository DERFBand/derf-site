---
name: derf-platform-worker
description: >-
  GitHub issues whose deliverable is only an off-site platform action (Instagram
  bio, YouTube upload, VK post). Use instead of derf-issue-worker when lessons
  #89–99 apply; worktree /tmp/derf-worker-issue-N; end with URLs and inbox, not
  an empty PR.
---

# Platform issue (off-site deliverable)

Read the issue on DERFBand/derf-site. If success is **only** a change on YouTube, TikTok, Instagram, VK, Telegram, or another external console — follow this skill, not the default «one PR» path in `derf-issue-worker`.

## When to use

- Lessons **#89–99**: expected result is platform-only → **`NO_PULL_REQUEST`** + inbox note.
- Issues like **#90** (YouTube archive), **#93** (Instagram), handle/bio, banner, pin — often no repo diff.
- Runner may still launch these; **do not** open a hollow PR «for the checklist».

## When to use `derf-issue-worker` instead

- Site copy, API, catalog JSON, nginx snippets, upload **tools** in repo, tests, or ledger files the issue names explicitly.

## Checkout and isolation

| Situation | Checkout |
| --- | --- |
| Need repo scripts (`tools/upload_short`, `brand/promo`, skills) | Main repo or `git worktree add /tmp/derf-worker-issue-<n> main` |
| Owner’s primary branch has WIP (shorts, `.next`) | **Do not** reset their branch; use worktree |
| Issue branch missing shorts tooling | Do not `git reset --hard` shorts onto main — see `brand/short-clips/AGENT-CHECKOUT.md` |

Briefs under `~/.local/derf-ticket-watch/prompts/` are launch hints; **skills in this repo** are the source of truth.

## Skill routing

| Platform task | Skill |
| --- | --- |
| Daily Short wave | `derf-short-publish` |
| Concert VK wall / schedule / DMs | `derf-promo-vk` |
| Channel banner, long-form, Studio | `derf-youtube-channel-ops` |
| OAuth / tokens first-time | `derf-secrets-oauth` |
| MusicBrainz / Discogs / site SEO | `derf-seo-identity` |

## Owner interaction

- **AskQuestion** (or explicit chat) for handle spelling, bio text, avatar choice, public Russian caption — when the issue is ambiguous.
- **«согласовано»** required before any public Russian post (promo + many platform tickets).
- Do not steal focus: background Safari / Cursor browser tab; no Computer Use in foreground; do not close or hijack the owner’s upload tabs.

## Deliverable

1. **URLs** (post, video, profile section) in the report.
2. Inbox note: `.cursor/skills/derf-issue-learn/inbox/issue-<number>.md` with outcome `NO_PULL_REQUEST` or PR URL if the issue also required a repo change.
3. Optional repo commit **only** when the issue asks (e.g. caption draft under `brand/promo/`, ledger line) — still no PR if that was not the ticket’s code goal.

## Ticket runner

`agents/derf-ticket-runner` may launch platform issues like code issues; this skill tells the **agent** not to fabricate a PR. Watch merge/deploy steps do not apply to `NO_PULL_REQUEST` runs.