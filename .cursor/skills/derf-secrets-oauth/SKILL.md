---
name: derf-secrets-oauth
description: >-
  One-time OAuth and token setup for YouTube, TikTok, VK clips, Instagram upload
  tools. Paths under ~/.config/derf/; no secrets in git or chat. Redirect URI
  pitfalls (TikTok localhost, inbox mode).
---

# Upload platform secrets (setup only)

Operational uploads: `tools/upload_short/README.md`, `derf-short-publish`. This skill is **initial wiring** and **rotation**, not daily publish.

## Storage

| Path | Contents |
| --- | --- |
| `~/.config/derf/upload-short.env` | `YOUTUBE_*`, `VK_UPLOAD_TOKEN`, `INSTAGRAM_*`, `TIKTOK_*` env vars |
| `~/.config/derf/tiktok-token.json` | TikTok refresh rotation (`TIKTOK_TOKEN_FILE`) |

Never commit these. Never paste token values into GitHub issues or chat.

## TikTok

- Portal: Login Kit Web redirect **`https://derfband.com/tiktok-oauth/callback`** — **no localhost** for Web apps.
- Login script listens on `127.0.0.1:8765` via nginx forward from derfband.com.
- **Sandbox** until app audit: sandbox client key/secret + @derfmusic as target user.
- Scopes: `video.upload`, `video.manage` — no `video.publish` on token; **do not** use API inbox / `TIKTOK_POST_MODE=draft` as publish path.
- Authorise in **Safari**: `python tools/upload_short/tiktok_login.py` (venv per README).

## YouTube

- OAuth offline refresh with `youtube.upload` + `youtube.readonly`.
- Channel `UCJHF9n2ttP_5xfiY1W9QyaA`.

## VK clips

- **`VK_UPLOAD_TOKEN` must be a user token** with clip rights — community group API key fails `shortVideo.*` (error 27).
- Validate: `python3 tools/upload_short/validate_upload_secrets.py`.
- Refresh from background Safari: `vk_safari_token.py`.

## Instagram

- Meta app: `instagram_content_publish`, long-lived token.
- Scripts: `brand/promo/scripts/derf-ig-*` for explorer token pull when documented.

## Checklist after setup

```bash
python3 tools/upload_short/validate_upload_secrets.py
# optional dry-run:
python3 tools/upload-short --platform youtube --dry-run --file ... --caption ...
```

## Common failures

| Error | Fix |
| --- | --- |
| `invalid_grant` TikTok | Re-run `tiktok_login.py` |
| `unauthorized_client` | Wrong sandbox vs production keys |
| Inbox / `v_inbox_file` id | Wrong mode — use Safari publish path per short-publish skill |
| IG broken redirect / Meta link | Fix app domains in Meta developer console |

Fold new portal quirks into `derf-issue-learn` after one verified fix.