# tools.vk_promo

Stdio MCP server for VK **invite** workflows (fixed templates, ledger, `confirm` gate). See `brand/promo/VK-DM-INVITE.md`.

## Run

```bash
export PYTHONPATH=/path/to/derf-site
python3 -m tools.vk_promo mcp
```

Or `brand/promo/scripts/derf-vk-promo-mcp.sh` from a checkout.

## Cursor

Add an MCP server entry pointing at the shell wrapper (or `python3 -m tools.vk_promo mcp` with `cwd` = repo root and `PYTHONPATH` set). Reload the window after edits.

## Safety

- No arbitrary `messages.send` text through MCP.
- `vk_promo_dm_send` requires `confirm: true`.
- `vk_promo_delete_messages` requires `confirm: true` and explicit `message_ids`.

Secrets and roster/ledger live under `~/.config/derf/` — never commit them.