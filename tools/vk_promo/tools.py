"""MCP tools for VK invite DMs: fixed templates only, send gated by confirm."""

from __future__ import annotations

import importlib.util
import subprocess
import sys
from pathlib import Path
from typing import Any

REPO = Path(__file__).resolve().parents[2]
INVITE = REPO / "brand" / "promo" / "scripts" / "vk-dm-invite.py"
EXPORT = REPO / "brand" / "promo" / "scripts" / "vk-export-safari-session.py"
DEFAULT_LEDGER = Path.home() / ".config" / "derf" / "vk-invite-ledger.jsonl"
DEFAULT_ROSTER = Path.home() / ".config" / "derf" / "vk-invite-roster.json"
DEFAULT_ENV = Path.home() / ".config" / "derf" / "upload-short.env"
EXCLUSIONS = REPO / "brand" / "promo" / "vk-invite-exclusions.json"
TOOL_DEFINITIONS = (
    {
        "name": "vk_promo_token_check",
        "description": "Проверить личный токен (Safari → env): users.get. Не шлёт сообщений.",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "vk_promo_refresh_user_token",
        "description": "Обновить VK_ACCESS_TOKEN из вкладки vk.com в Safari в upload-short.env.",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "vk_promo_dm_stats",
        "description": "Сколько в очереди на send (ты/вы), сколько в ledger, без вызова messages.send.",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "vk_promo_dm_plan",
        "description": "План рассылки (как vk-dm-invite plan): превью в текстовом файле.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "preview_path": {
                    "type": "string",
                    "description": "Куда записать превью (по умолчанию /tmp/vk-dm-plan.txt)",
                },
                "existing_dialog_only": {
                    "type": "boolean",
                    "description": "Только получатели с уже существующим личным диалогом",
                },
            },
        },
    },
    {
        "name": "vk_promo_dm_send",
        "description": (
            "Отправить очередь через vk-dm-invite send --send. "
            "Без confirm=true только возвращает предупреждение. "
            "Не принимает произвольный текст."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "confirm": {"type": "boolean"},
                "delay_seconds": {"type": "number"},
                "existing_dialog_only": {
                    "type": "boolean",
                    "description": "Только получатели с уже существующим личным диалогом в VK",
                },
            },
            "required": ["confirm"],
        },
    },
    {
        "name": "vk_promo_export_safari_session",
        "description": "Экспорт cookies/localStorage/access_token в ~/.config/derf/vk-safari-session/.",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "vk_promo_delete_messages",
        "description": (
            "Удалить исходящие по message_id (например тестовые пробы). "
            "confirm=true обязателен."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "message_ids": {
                    "type": "array",
                    "items": {"type": "integer"},
                },
                "confirm": {"type": "boolean"},
            },
            "required": ["message_ids", "confirm"],
        },
    },
)


def list_tools() -> list[dict[str, Any]]:
    return [dict(t) for t in TOOL_DEFINITIONS]


def _load_invite_module() -> Any:
    cached = sys.modules.get("vk_dm_invite")
    if cached is not None:
        return cached
    spec = importlib.util.spec_from_file_location("vk_dm_invite", INVITE)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Не найден {INVITE}")
    mod = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = mod
    sys.modules["vk_dm_invite"] = mod
    spec.loader.exec_module(mod)
    return mod


def _invite_stats() -> dict[str, Any]:
    if not DEFAULT_ROSTER.is_file():
        return {
            "eligible": 0,
            "in_ledger": 0,
            "pending_total": 0,
            "pending_ty": 0,
            "pending_vy": 0,
            "ledger_path": str(DEFAULT_LEDGER),
            "roster_missing": str(DEFAULT_ROSTER),
        }
    m = _load_invite_module()
    missing = []
    if not EXCLUSIONS.is_file():
        missing.append(str(EXCLUSIONS))
    if not m.DEFAULT_TEMPLATES.is_file():
        missing.append(str(m.DEFAULT_TEMPLATES))
    if missing:
        return {
            "eligible": 0,
            "in_ledger": 0,
            "pending_total": 0,
            "pending_ty": 0,
            "pending_vy": 0,
            "ledger_path": str(DEFAULT_LEDGER),
            "assets_missing": missing,
        }
    templates = m.load_json(m.DEFAULT_TEMPLATES)
    _, exclude_subs, umf_skip_subs, exclude_ids, special, recipients = m.load_roster(
        DEFAULT_ROSTER, EXCLUSIONS
    )
    eligible = pending_ty = pending_vy = 0
    ledger_n = 0
    for r in recipients:
        if r.user_id in special:
            continue
        variant, _ = m.message_variant(
            templates, r.tone, r.first_name, r.events, umf_skip_subs, r.note
        )
        if r.user_id in exclude_ids or r.skip or m.name_matches(r.first_name, r.note, exclude_subs):
            continue
        eligible += 1
        if m.ledger_sent(DEFAULT_LEDGER, r.user_id, variant):
            ledger_n += 1
            continue
        if r.tone == "ty":
            pending_ty += 1
        else:
            pending_vy += 1
    return {
        "eligible": eligible,
        "in_ledger": ledger_n,
        "pending_total": pending_ty + pending_vy,
        "pending_ty": pending_ty,
        "pending_vy": pending_vy,
        "ledger_path": str(DEFAULT_LEDGER),
    }


def call_tool(name: str, arguments: dict[str, Any] | None = None) -> dict[str, Any]:
    args = arguments or {}
    if name == "vk_promo_token_check":
        m = _load_invite_module()
        token = m.resolve_token(DEFAULT_ENV, "X", safari_fallback=True, actor="user")
        me = m.vk_call("users.get", token)
        return {"ok": True, "user_id": me[0]["id"], "first_name": me[0].get("first_name")}

    if name == "vk_promo_refresh_user_token":
        m = _load_invite_module()
        token = m.resolve_token(DEFAULT_ENV, "X", safari_fallback=True, actor="user")
        return {"ok": True, "token_length": len(token), "saved_to": str(DEFAULT_ENV)}

    if name == "vk_promo_dm_stats":
        return _invite_stats()

    if name == "vk_promo_dm_plan":
        preview = Path(args.get("preview_path") or "/tmp/vk-dm-plan.txt")
        if not INVITE.is_file():
            raise FileNotFoundError(f"Missing {INVITE}")
        plan_cmd = [
            sys.executable,
            str(INVITE),
            "--ledger",
            str(DEFAULT_LEDGER),
            "--actor",
            "user",
            "plan",
            "--preview",
            str(preview),
        ]
        if args.get("existing_dialog_only"):
            plan_cmd.append("--existing-dialog-only")
        proc = subprocess.run(
            plan_cmd,
            capture_output=True,
            text=True,
            cwd=str(REPO), check=False,
        )
        if proc.returncode != 0:
            raise RuntimeError(proc.stderr or proc.stdout)
        return {"preview_path": str(preview), "stats": _invite_stats()}

    if name == "vk_promo_dm_send":
        if not args.get("confirm"):
            return {
                "ok": False,
                "error": "Нужно confirm=true. Сначала vk_promo_dm_plan.",
                "stats": _invite_stats(),
            }
        delay = float(args.get("delay_seconds") or 1.0)
        cmd = [
            sys.executable,
            str(INVITE),
            "--ledger",
            str(DEFAULT_LEDGER),
            "--actor",
            "user",
            "--delay",
            str(delay),
        ]
        if args.get("existing_dialog_only"):
            cmd.append("--existing-dialog-only")
        cmd.extend(["send", "--send"])
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            cwd=str(REPO), check=False,
        )
        return {
            "ok": proc.returncode == 0,
            "exit_code": proc.returncode,
            "log_tail": "\n".join((proc.stdout or proc.stderr or "").splitlines()[-40:]),
        }

    if name == "vk_promo_export_safari_session":
        if not EXPORT.is_file():
            raise FileNotFoundError(f"Missing {EXPORT}")
        proc = subprocess.run(
            [sys.executable, str(EXPORT)],
            capture_output=True,
            text=True,
            cwd=str(REPO), check=False,
        )
        if proc.returncode != 0:
            raise RuntimeError(proc.stderr or proc.stdout)
        return {"ok": True, "message": (proc.stdout or "").strip()}

    if name == "vk_promo_delete_messages":
        if not args.get("confirm"):
            raise ValueError("confirm=true обязателен")
        ids = [int(x) for x in args.get("message_ids") or []]
        if not ids:
            raise ValueError("message_ids пуст")
        m = _load_invite_module()
        token = m.resolve_token(DEFAULT_ENV, "X", safari_fallback=True, actor="user")
        deleted = []
        for mid in ids:
            m.vk_call("messages.delete", token, message_ids=mid, delete_for_all=1)
            deleted.append(mid)
        return {"ok": True, "deleted": deleted}

    raise ValueError(f"Unknown tool: {name}")
