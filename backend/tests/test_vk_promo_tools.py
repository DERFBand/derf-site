"""VK promo invite helpers and MCP tools (no live VK)."""

from __future__ import annotations

import importlib.util
import json
import sys
import tempfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
TOOLS = REPO_ROOT / "tools"
if str(TOOLS) not in sys.path:
    sys.path.insert(0, str(TOOLS))

INVITE = REPO_ROOT / "brand" / "promo" / "scripts" / "vk-dm-invite.py"


def _load_invite():
    spec = importlib.util.spec_from_file_location("vk_dm_invite_test", INVITE)
    assert spec is not None
    assert spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = mod
    spec.loader.exec_module(mod)
    return mod


def test_message_variant_garage_only_for_umf_skip_name():
    mod = _load_invite()
    templates = {
        "ty": "ty both",
        "vy": "vy {first_name}",
        "ty_garage_only": "ty garage",
        "vy_garage_only": "vy garage",
    }
    variant, text = mod.message_variant(
        templates, "vy", "Иван", "both", ["Голышев"], "Голышев Аль."
    )
    assert variant == "garage-only"
    assert "garage" in text


def test_ledger_sent_matches_campaign_variant():
    mod = _load_invite()
    with tempfile.TemporaryDirectory() as tmp:
        ledger = Path(tmp) / "ledger.jsonl"
        ledger.write_text(
            json.dumps(
                {
                    "campaign": mod.CAMPAIGN_ID,
                    "variant": "both",
                    "user_id": 42,
                    "message_id": 1,
                }
            )
            + "\n",
            encoding="utf-8",
        )
        assert mod.ledger_sent(ledger, 42, "both")
        assert not mod.ledger_sent(ledger, 42, "garage-only")


def test_vk_promo_dm_send_rejects_without_confirm():
    from tools.vk_promo.tools import call_tool

    out = call_tool("vk_promo_dm_send", {"confirm": False})
    assert out.get("ok") is False
    assert "confirm" in (out.get("error") or "").lower()


def test_vk_promo_list_tools_includes_plan_and_send():
    from tools.vk_promo.tools import list_tools

    names = {t["name"] for t in list_tools()}
    assert "vk_promo_dm_plan" in names
    assert "vk_promo_dm_send" in names
    assert "vk_promo_token_check" in names
