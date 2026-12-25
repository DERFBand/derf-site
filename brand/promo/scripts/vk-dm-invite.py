#!/usr/bin/env python3
"""План и отправка личных приглашений подписчикам от сообщества VK."""

from __future__ import annotations

import argparse
import json
import os
import random
import subprocess
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from urllib.parse import urlencode
from urllib.request import Request, urlopen

SCRIPTS = Path(__file__).resolve().parent
PROMO = SCRIPTS.parent
DEFAULT_TEMPLATES = PROMO / "assets" / "vk-dm-templates.json"
DEFAULT_EXCLUSIONS = PROMO / "vk-invite-exclusions.json"
DEFAULT_ROSTER = Path.home() / ".config" / "derf" / "vk-invite-roster.json"
DEFAULT_ENV = Path.home() / ".config" / "derf" / "upload-short.env"
VK_API = "https://api.vk.com/method"
API_VERSION = "5.199"
GROUP_ID_DERF = 211531138
CAMPAIGN_ID = "december-2026"


@dataclass
class Recipient:
    user_id: int
    first_name: str
    tone: str
    events: str
    skip: bool
    note: str = ""


def _load_dotenv(path: Path) -> dict[str, str]:
    out: dict[str, str] = {}
    if not path.is_file():
        return out
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, _, v = line.partition("=")
        out[k.strip()] = v.strip().strip('"').strip("'")
    return out


def vk_call(method: str, token: str, **params: Any) -> Any:
    params.setdefault("v", API_VERSION)
    params["access_token"] = token
    body = urlencode(params).encode("utf-8")
    headers = {"User-Agent": "Mozilla/5.0 (derf-vk-dm-invite)"}
    if method == "messages.send":
        req = Request(
            f"{VK_API}/{method}",
            data=body,
            method="POST",
            headers={**headers, "Content-Type": "application/x-www-form-urlencoded"},
        )
    else:
        req = Request(f"{VK_API}/{method}?{body.decode()}", headers=headers)
    with urlopen(req, timeout=60) as resp:
        data = json.loads(resp.read().decode())
    if "error" in data:
        err = data["error"]
        raise RuntimeError(f"VK {method}: {err.get('error_code')} {err.get('error_msg')}")
    return data.get("response")


def load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def _token_works(token: str) -> bool:
    try:
        vk_call("users.get", token)
        return True
    except RuntimeError:
        return False


def _persist_user_token(env_path: Path, token: str) -> None:
    if not env_path.is_file():
        env_path.parent.mkdir(parents=True, exist_ok=True)
        env_path.write_text(f"VK_ACCESS_TOKEN={token}\n", encoding="utf-8")
        return
    lines: list[str] = []
    found = False
    for line in env_path.read_text(encoding="utf-8").splitlines():
        if line.startswith("VK_ACCESS_TOKEN="):
            lines.append(f"VK_ACCESS_TOKEN={token}")
            found = True
        else:
            lines.append(line)
    if not found:
        lines.append(f"VK_ACCESS_TOKEN={token}")
    env_path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def resolve_token(
    env_path: Path,
    token_env: str,
    *,
    safari_fallback: bool,
    actor: str,
) -> str:
    env = {**_load_dotenv(env_path), **os.environ}
    if actor == "user":
        tok = _safari_user_token()
        if tok and _token_works(tok):
            _persist_user_token(env_path, tok)
            return tok
        for key in ("VK_ACCESS_TOKEN", token_env):
            if key and env.get(key) and _token_works(env[key]):
                return env[key]
        if tok:
            return tok
        raise SystemExit(
            "Личный токен: вкладка vk.com в Safari (обновите ленту) или "
            f"VK_ACCESS_TOKEN в {env_path}. См. VK-DM-INVITE.md"
        )
    for key in (token_env, "VK_COMMUNITY_MESSAGES_TOKEN", "VK_UPLOAD_TOKEN"):
        if key and env.get(key):
            return env[key]
    if safari_fallback:
        tok = _safari_user_token()
        if tok:
            return tok
    raise SystemExit(
        "Токен сообщества: VK_COMMUNITY_MESSAGES_TOKEN в "
        f"{env_path}. Личная рассылка: --actor user. См. VK-DM-INVITE.md"
    )


def _safari_user_token() -> str:
    token_js = SCRIPTS / "vk-bg-extract-token.js"
    if token_js.is_file():
        js = token_js.read_text(encoding="utf-8")
    else:
        js = r"""
(function () {
  var html = document.documentElement.innerHTML;
  var m = html.match(/access_token["']?\s*[:=]\s*["'](vk1\.a\.[^"']+)/);
  return m ? m[1] : "";
})()
"""
    runner = SCRIPTS / "safari-bg-run-js.py"
    proc = subprocess.run(
        [sys.executable, str(runner)],
        input=js,
        capture_output=True,
        text=True,
    )
    if proc.returncode != 0:
        return ""
    token = (proc.stdout or "").strip()
    return token if token.startswith("vk1.a.") else ""


def load_exclusions(path: Path) -> tuple[list[str], list[int], dict[int, dict]]:
    if not path.is_file():
        return [], [], {}
    raw = load_json(path)
    subs = [str(s) for s in raw.get("exclude_name_substrings", [])]
    ids = [int(x) for x in raw.get("exclude_user_ids", [])]
    special = {int(k): v for k, v in (raw.get("special_messages") or {}).items()}
    return subs, ids, special


def load_roster(
    path: Path, exclusions_path: Path
) -> tuple[int, list[str], list[str], list[int], dict[int, dict], list[Recipient]]:
    raw = load_json(path)
    group_id = int(raw.get("group_id", GROUP_ID_DERF))
    ex_subs, ex_ids, special = load_exclusions(exclusions_path)
    exclude_subs = list(
        dict.fromkeys([str(s) for s in raw.get("exclude_name_substrings", [])] + ex_subs)
    )
    umf_skip_subs = [str(s) for s in raw.get("umf_skip_name_substrings", ["Голышев", "Варб"])]
    exclude_ids = list(
        dict.fromkeys([int(x) for x in raw.get("exclude_user_ids", [])] + ex_ids)
    )
    recipients: list[Recipient] = []
    for row in raw.get("recipients", []):
        recipients.append(
            Recipient(
                user_id=int(row["user_id"]),
                first_name=str(row.get("first_name") or "друг"),
                tone=str(row.get("tone") or "vy").lower(),
                events=str(row.get("events") or "both").lower(),
                skip=bool(row.get("skip", False)),
                note=str(row.get("note") or ""),
            )
        )
    return group_id, exclude_subs, umf_skip_subs, exclude_ids, special, recipients


def name_matches(first_name: str, note: str, substrings: list[str]) -> bool:
    blob = f"{first_name} {note}"
    return any(s.lower() in blob.lower() for s in substrings if s)


def message_variant(
    templates: dict,
    tone: str,
    first_name: str,
    events: str,
    umf_skip_subs: list[str],
    note: str,
) -> tuple[str, str]:
    """Возвращает (variant_id, text). variant_id для ledger."""
    if tone not in ("ty", "vy"):
        tone = "vy"
    garage_only = events == "garage" or (
        events == "both" and name_matches(first_name, note, umf_skip_subs)
    )
    if garage_only:
        key = f"{tone}_garage_only"
        variant = "garage-only"
    else:
        key = tone
        variant = "both"
    text = templates[key].replace("{first_name}", first_name).strip()
    return variant, text


def render_special(templates: dict, template_key: str) -> tuple[str, str]:
    text = str(templates[template_key]).strip()
    return template_key, text


def ledger_sent(ledger: Path, user_id: int, variant: str) -> bool:
    if not ledger.is_file():
        return False
    for line in ledger.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError:
            continue
        if (
            row.get("campaign") == CAMPAIGN_ID
            and int(row.get("user_id", 0)) == user_id
            and row.get("variant") == variant
        ):
            return True
    return False


def fetch_dialog_user_ids(token: str, *, delay: float = 0.35) -> set[int]:
    """user_id личных диалогов (messages.getConversations), без сообществ."""
    out: set[int] = set()
    offset = 0
    while True:
        resp = vk_call(
            "messages.getConversations",
            token,
            offset=offset,
            count=200,
            filter="all",
        )
        items = resp.get("items") or []
        if not items:
            break
        for row in items:
            peer = (row.get("conversation") or {}).get("peer") or {}
            if peer.get("type") == "user" and peer.get("id"):
                out.add(int(peer["id"]))
        offset += len(items)
        time.sleep(delay)
        if len(items) < 200:
            break
    return out


def can_message(token: str, actor: str, group_id: int, user_id: int) -> tuple[bool, str]:
    if actor == "user":
        resp = vk_call("users.get", token, user_ids=user_id, fields="can_write_private_message")
        if not resp:
            return False, "users.get пусто"
        row = resp[0]
        if row.get("can_write_private_message") == 1:
            return True, "ok"
        return False, "can_write_private_message≠1"
    allowed = vk_call(
        "groups.isMessagesFromGroupAllowed",
        token,
        group_id=group_id,
        user_id=user_id,
    )
    if allowed.get("is_allowed"):
        return True, "ok"
    return False, "нет разрешения ЛС от группы"


def append_ledger(ledger: Path, user_id: int, variant: str, message_id: int) -> None:
    ledger.parent.mkdir(parents=True, exist_ok=True)
    row = {
        "campaign": CAMPAIGN_ID,
        "variant": variant,
        "user_id": user_id,
        "message_id": message_id,
        "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }
    with ledger.open("a", encoding="utf-8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")


def cmd_plan(args: argparse.Namespace) -> int:
    token = resolve_token(
        args.env_file, args.token_env, safari_fallback=False, actor=args.actor
    )
    group_id, exclude_subs, umf_skip_subs, exclude_ids, special, recipients = load_roster(
        args.roster, args.exclusions
    )
    templates = load_json(args.templates)
    dialog_ids: set[int] | None = None
    if args.existing_dialog_only:
        dialog_ids = fetch_dialog_user_ids(token, delay=args.delay)

    lines: list[str] = []
    stats = {
        "skip": 0,
        "excluded": 0,
        "denied": 0,
        "ok": 0,
        "ledger": 0,
        "special": 0,
        "no_dialog": 0,
    }

    for uid, spec in special.items():
        key = spec.get("template_key", "")
        if key not in templates:
            continue
        stats["special"] += 1
        _, body = render_special(templates, key)
        lines.extend([f"--- SPECIAL user_id={uid} {spec.get('note','')} ---", body, ""])

    for r in recipients:
        if r.user_id in special:
            continue
        variant, body = message_variant(
            templates, r.tone, r.first_name, r.events, umf_skip_subs, r.note
        )
        if r.user_id in exclude_ids:
            stats["excluded"] += 1
            lines.append(f"# {r.user_id} EXCLUDED id\n")
            continue
        if r.skip or name_matches(r.first_name, r.note, exclude_subs):
            stats["skip"] += 1
            lines.append(f"# {r.user_id} SKIP {r.first_name} {r.note}\n")
            continue
        if args.ledger and ledger_sent(args.ledger, r.user_id, variant):
            stats["ledger"] += 1
            lines.append(f"# {r.user_id} ALREADY {variant}\n")
            continue
        if dialog_ids is not None and r.user_id not in dialog_ids:
            stats["no_dialog"] += 1
            lines.append(f"# {r.user_id} NO_EXISTING_DIALOG {r.first_name}\n")
            continue

        ok, why = can_message(token, args.actor, group_id, r.user_id)
        time.sleep(args.delay)
        if not ok:
            stats["denied"] += 1
            lines.append(f"# {r.user_id} DENIED ({why}) {r.first_name}\n")
            continue

        stats["ok"] += 1
        header = f"--- user_id={r.user_id} variant={variant} tone={r.tone} ---"
        lines.extend([header, body, ""])

    summary = (
        f"Итого: можно написать {stats['ok']}, "
        f"запрещено VK {stats['denied']}, skip {stats['skip']}, "
        f"exclude id {stats['excluded']}, уже в ledger {stats['ledger']}, "
        f"без диалога {stats['no_dialog']}, "
        f"отдельные special {stats['special']}"
    )
    out = "\n".join(lines) + "\n" + summary + "\n"
    print(out)
    if args.preview:
        args.preview.write_text(out, encoding="utf-8")
    return 0


def cmd_send(args: argparse.Namespace) -> int:
    if not args.send:
        raise SystemExit("Отправка только с флагом --send")
    token = resolve_token(
        args.env_file, args.token_env, safari_fallback=False, actor=args.actor
    )
    group_id, exclude_subs, umf_skip_subs, exclude_ids, special, recipients = load_roster(
        args.roster, args.exclusions
    )
    templates = load_json(args.templates)
    dialog_ids: set[int] | None = None
    if args.existing_dialog_only:
        dialog_ids = fetch_dialog_user_ids(token, delay=args.delay)
        print(f"Диалогов в списке VK: {len(dialog_ids)}")

    sent = 0
    deny_streak = 0
    for uid, spec in special.items():
        key = spec.get("template_key", "")
        if key not in templates:
            continue
        variant, body = render_special(templates, key)
        if args.ledger and ledger_sent(args.ledger, uid, variant):
            continue
        ok, _ = can_message(token, args.actor, group_id, uid)
        time.sleep(args.delay)
        if not ok:
            continue
        if not args.dry_run:
            mid = vk_call(
                "messages.send",
                token,
                user_id=uid,
                random_id=random.randint(1, 2_000_000_000),
                message=body,
            )
            if args.ledger:
                append_ledger(args.ledger, uid, variant, int(mid))
            sent += 1
            print(f"sent SPECIAL {uid} message_id={mid}")
        else:
            print(f"would send SPECIAL {uid}:\n{body}\n---")

    for r in recipients:
        if r.user_id in special:
            continue
        variant, body = message_variant(
            templates, r.tone, r.first_name, r.events, umf_skip_subs, r.note
        )
        if r.user_id in exclude_ids or r.skip or name_matches(r.first_name, r.note, exclude_subs):
            continue
        if args.ledger and ledger_sent(args.ledger, r.user_id, variant):
            continue
        if dialog_ids is not None and r.user_id not in dialog_ids:
            continue

        ok, _ = can_message(token, args.actor, group_id, r.user_id)
        time.sleep(args.delay)
        if not ok:
            continue

        if args.dry_run:
            print(f"would send to {r.user_id} ({variant}):\n{body}\n---")
            continue

        try:
            mid = vk_call(
                "messages.send",
                token,
                user_id=r.user_id,
                random_id=random.randint(1, 2_000_000_000),
                message=body,
            )
        except RuntimeError as exc:
            err = str(exc)
            print(f"FAIL {r.user_id} ({r.first_name} {r.note}): {err}")
            if ": 7 " in err:
                deny_streak += 1
                if deny_streak >= 5:
                    print(
                        "STOP: пять подряд messages.send:7 — похоже, VK не даёт "
                        "открывать новые ЛС через API (вручную в клиенте может "
                        "работать). Остальное — позже или из интерфейса vk.com."
                    )
                    break
            else:
                deny_streak = 0
            if ": 6 " in err or "Too many" in err:
                time.sleep(90)
                try:
                    mid = vk_call(
                        "messages.send",
                        token,
                        user_id=r.user_id,
                        random_id=random.randint(1, 2_000_000_000),
                        message=body,
                    )
                except RuntimeError as exc2:
                    print(f"FAIL2 {r.user_id}: {exc2}")
                    time.sleep(args.delay)
                    continue
            else:
                time.sleep(args.delay)
                continue
        time.sleep(args.delay)
        if args.ledger:
            append_ledger(args.ledger, r.user_id, variant, int(mid))
        deny_streak = 0
        sent += 1
        print(f"sent {r.user_id} message_id={mid} variant={variant}")

    print(f"Отправлено: {sent}")
    return 0


def cmd_draft_members(args: argparse.Namespace) -> int:
    token = resolve_token(
        args.env_file, args.token_env, safari_fallback=True, actor=args.actor
    )
    group_id = GROUP_ID_DERF
    if args.roster.is_file():
        group_id, _, _, _, _, _ = load_roster(args.roster, args.exclusions)

    all_items: list[dict] = []
    offset = 0
    page = min(args.limit, 1000)
    while len(all_items) < args.limit:
        batch = min(1000, args.limit - len(all_items))
        resp = vk_call(
            "groups.getMembers",
            token,
            group_id=group_id,
            sort="time_desc",
            offset=offset,
            count=batch,
            fields="first_name,last_name",
        )
        items = resp.get("items", [])
        if not items:
            break
        all_items.extend(items)
        offset += len(items)
        time.sleep(args.delay)
        if len(items) < batch:
            break

    draft = {
        "group_id": group_id,
        "exclude_user_ids": [],
        "exclude_name_substrings": [],
        "umf_skip_name_substrings": ["Голышев", "Варб"],
        "recipients": [
            {
                "user_id": u["id"],
                "first_name": u.get("first_name", ""),
                "tone": "vy",
                "events": "both",
                "skip": True,
                "note": u.get("last_name", ""),
            }
            for u in all_items
        ],
    }
    text = json.dumps(draft, ensure_ascii=False, indent=2) + "\n"
    out_path = args.out or DEFAULT_ROSTER
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(text, encoding="utf-8")
    print(f"Wrote {len(all_items)} subscribers to {out_path} (все skip: true — отметьте tone и skip)")
    return 0


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--roster", type=Path, default=DEFAULT_ROSTER)
    p.add_argument("--templates", type=Path, default=DEFAULT_TEMPLATES)
    p.add_argument("--exclusions", type=Path, default=DEFAULT_EXCLUSIONS)
    p.add_argument("--env-file", type=Path, default=DEFAULT_ENV)
    p.add_argument("--token-env", default="VK_COMMUNITY_MESSAGES_TOKEN")
    p.add_argument("--delay", type=float, default=0.35, help="Пауза между вызовами API")
    p.add_argument("--ledger", type=Path, default=None)
    p.add_argument(
        "--actor",
        choices=("user", "community"),
        default="user",
        help="user = ЛС с личной страницы (Safari); community = от имени группы",
    )
    p.add_argument(
        "--existing-dialog-only",
        action="store_true",
        help="Только user_id из messages.getConversations (уже был диалог)",
    )

    sub = p.add_subparsers(dest="cmd", required=True)

    pp = sub.add_parser("plan", help="Проверка и превью текстов")
    pp.add_argument("--preview", type=Path, default=None)
    pp.set_defaults(func=cmd_plan)

    ps = sub.add_parser("send", help="Отправка (нужен --send)")
    ps.add_argument("--send", action="store_true")
    ps.add_argument("--dry-run", action="store_true")
    ps.set_defaults(func=cmd_send)

    pd = sub.add_parser(
        "draft-members",
        help="Список подписчиков (токен Safari vk.com или API)",
    )
    pd.add_argument("--limit", type=int, default=500)
    pd.add_argument("--out", type=Path, default=None)
    pd.set_defaults(func=cmd_draft_members)

    args = p.parse_args()
    if args.roster and not args.roster.is_file() and args.cmd != "draft-members":
        raise SystemExit(f"Нет ростера {args.roster} — запустите draft-members")
    return int(args.func(args))


if __name__ == "__main__":
    sys.exit(main())