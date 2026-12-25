#!/usr/bin/env python3
"""Снять сессию VK из Safari: cookies (вкл. remixsid), localStorage, access_token.

Пишет в ~/.config/derf/vk-safari-session/ (chmod 600 у файлов — не в git).
Требует: вкладка vk.com/vk.ru в Safari; для cookies — browser-cookie3 в venv или pip.

  python3 -m venv /tmp/vk-cookie-venv && /tmp/vk-cookie-venv/bin/pip install browser-cookie3
  /tmp/vk-cookie-venv/bin/python brand/promo/scripts/vk-export-safari-session.py
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

OUT = Path.home() / ".config" / "derf" / "vk-safari-session"
SCRIPTS = Path(__file__).resolve().parent
RUN_JS = SCRIPTS / "safari-bg-run-js.py"
EXTRACT = SCRIPTS / "vk-bg-extract-token.js"


def _run_js(code: str) -> str:
    proc = subprocess.run(
        [sys.executable, str(RUN_JS)],
        input=code.encode("utf-8"),
        capture_output=True, check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.decode() or proc.stdout.decode())
    return proc.stdout.decode().strip()


def export_local_storage() -> None:
    js = r"""
(function () {
  var o = {};
  for (var i = 0; i < localStorage.length; i++) {
    var k = localStorage.key(i);
    o[k] = localStorage.getItem(k);
  }
  return JSON.stringify(o);
})();
"""
    raw = _run_js(js)
    (OUT / "localStorage.json").write_text(raw, encoding="utf-8")


def export_token() -> None:
    proc = subprocess.run(
        [sys.executable, str(RUN_JS)],
        input=EXTRACT.read_bytes(),
        capture_output=True, check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.decode())
    token = (proc.stdout or b"").decode().strip()
    (OUT / "access_token.txt").write_text(token + "\n", encoding="utf-8")


def export_cookies() -> int:
    import importlib

    try:
        browser_cookie3 = importlib.import_module("browser_cookie3")
    except ImportError as exc:
        raise SystemExit(
            "Установите browser-cookie3 (venv): pip install browser-cookie3"
        ) from exc
    cookies = []
    seen: set[tuple[str, str]] = set()
    for c in browser_cookie3.safari(domain_name=".vk.ru"):
        key = (c.name, c.domain or "")
        if key in seen:
            continue
        seen.add(key)
        cookies.append(
            {
                "name": c.name,
                "value": c.value,
                "domain": c.domain,
                "path": c.path or "/",
                "secure": bool(c.secure),
                "expires": c.expires,
            }
        )
    (OUT / "cookies-vk.ru.json").write_text(
        json.dumps(cookies, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return len(cookies)


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    export_local_storage()
    export_token()
    n = export_cookies()
    for name in ("cookies-vk.ru.json", "localStorage.json", "access_token.txt"):
        path = OUT / name
        if path.is_file():
            os.chmod(path, 0o600)
    print(f"OK {OUT}: cookies={n}, remixsid present")
    print("Cursor Browser MCP не принимает Network.setCookie — сессию в Cursor так не перенести.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
