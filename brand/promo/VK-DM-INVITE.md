# VK personal invites (December 2026)

Companion to `.cursor/skills/derf-promo-vk/SKILL.md`. **Not** daily Shorts.

## Gates

1. Texts come only from `brand/promo/assets/vk-dm-templates.json` — no free-form MCP or CLI message bodies.
2. Exclusions: `brand/promo/vk-invite-exclusions.json` + per-roster fields.
3. **Owner approval** in chat on the plan file before any send (`vk_promo_dm_send` with `confirm=true` or `vk-dm-invite send --send`).
4. Ledger `~/.config/derf/vk-invite-ledger.jsonl` prevents duplicate variant per user per campaign.

## CLI

From repo root (roster defaults to `~/.config/derf/vk-invite-roster.json`):

```bash
# Preview (hits VK can_write checks; does not send)
python3 brand/promo/scripts/vk-dm-invite.py --actor user plan --preview /tmp/vk-dm-plan.txt

# Send only after owner approval
python3 brand/promo/scripts/vk-dm-invite.py --actor user --ledger ~/.config/derf/vk-invite-ledger.jsonl send --send
```

Draft subscriber list (all `skip: true` until edited):

```bash
python3 brand/promo/scripts/vk-dm-invite.py draft-members --limit 500
```

## MCP (Cursor)

```bash
brand/promo/scripts/derf-vk-promo-mcp.sh
```

Wire in Cursor MCP config (stdio), `PYTHONPATH` = repo root. Tools: `vk_promo_dm_plan` → owner reviews preview → `vk_promo_dm_send` with `confirm: true`.

## Token

Personal DMs use **`--actor user`**: token from Safari (`vk.com` tab) via `vk-bg-extract-token.js`, persisted as `VK_ACCESS_TOKEN` in `~/.config/derf/upload-short.env`. Community keys do not replace this for bulk personal sends.

## Session export (optional)

```bash
python3 brand/promo/scripts/vk-export-safari-session.py
```

Requires `pip install browser-cookie3` in the active interpreter for cookie export.