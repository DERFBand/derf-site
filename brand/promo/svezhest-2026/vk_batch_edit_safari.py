#!/usr/bin/env python3
"""Batch-rename VK Video cabinet entries via Safari JS + AX is fallback."""
from __future__ import annotations

import json
import subprocess
import time
from textwrap import dedent

VIDEOS = [
    ("456239198", "Das Licht"),
    ("456239199", "Вампир"),
    ("456239200", "The Flood"),
    ("456239201", "Vollständig"),
    ("456239202", "You"),
    ("456239204", "Memory"),
    ("456239205", "Time of Requital"),
    ("456239206", "Schmerz"),
]

BASE = (
    "https://cabinet.vkvideo.ru/dashboard/@club211531138"
    "?section=video_video_analytics&vid={vid}"
)


def title(song: str) -> str:
    return f"D.E.R.F. - {song} (СПб, «Свежесть Фест», Fish Fabrique, 2026-12-19)"


def description(song: str) -> str:
    return dedent(
        f"""\
        D.E.R.F. — {song}. Live · «Свежесть Фест» · Санкт-Петербург
        19.12.2026 · Fish Fabrique Craft & Music Bar

        Концерт на сайте: https://derfband.com/ru/shows/13
        VK: https://vk.com/derfmusic

        #DERF #metal #heavymetal #live #рок #метал #питер #спб #концерт #лайв"""
    ).strip()


def run_js(js: str) -> str:
    esc = js.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n")
    cmd = [
        "osascript",
        "-e",
        f'tell application "Safari" to do JavaScript "{esc}" in current tab of front window',
    ]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(r.stderr or r.stdout)
    return (r.stdout or "").strip()


def navigate(vid: str) -> None:
    url = BASE.format(vid=vid)
    subprocess.run(
        [
            "osascript",
            "-e",
            f'tell application "Safari" to set URL of current tab of front window to "{url}"',
        ],
        check=True,
    )
    time.sleep(3.5)


def edit_one(vid: str, song: str) -> dict:
    navigate(vid)
    t = title(song)
    d = description(song)
    js_open = """
    (function(){
      const btn = [...document.querySelectorAll('button')].find(b => (b.innerText||'').trim().startsWith('Редактировать'));
      if (!btn) return JSON.stringify({err:'no edit btn'});
      btn.click();
      return JSON.stringify({ok:'clicked edit'});
    })()
    """
    out = run_js(js_open)
    time.sleep(2)
    payload = json.dumps({"title": t, "desc": d}, ensure_ascii=False)
    js_fill = f"""
    (function(){{
      const data = {payload};
      const modal = [...document.querySelectorAll('[role=dialog], [class*=Modal]')]
        .find(el => (el.innerText||'').includes('Редактирование видео'));
      const root = modal || document;
      const titleInp = root.querySelector('input[placeholder], input[type=text]') ||
        [...root.querySelectorAll('input')].find(i => !i.type || i.type==='text');
      const area = root.querySelector('textarea');
      if (!titleInp || !area) return JSON.stringify({{err:'no fields', hasTitle:!!titleInp, hasArea:!!area}});
      const setVal = (el, val) => {{
        const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
        setter.call(el, val);
        el.dispatchEvent(new Event('input', {{bubbles:true}}));
        el.dispatchEvent(new Event('change', {{bubbles:true}}));
      }};
      setVal(titleInp, data.title);
      setVal(area, data.desc);
      const save = [...root.querySelectorAll('button')].find(b => (b.innerText||'').trim() === 'Сохранить' && !b.disabled);
      const saveAny = [...root.querySelectorAll('button')].find(b => (b.innerText||'').trim() === 'Сохранить');
      return JSON.stringify({{ok:'filled', titleLen: data.title.length, saveDisabled: saveAny ? saveAny.disabled : null}});
    }})()
    """
    fill_out = run_js(js_fill)
    time.sleep(0.5)
    js_save = """
    (function(){
      const modal = [...document.querySelectorAll('[role=dialog], [class*=Modal]')]
        .find(el => (el.innerText||'').includes('Редактирование видео'));
      const root = modal || document;
      const save = [...root.querySelectorAll('button')].find(b => (b.innerText||'').trim().startsWith('Сохранить') && !b.disabled);
      if (!save) return JSON.stringify({err:'no save', buttons:[...root.querySelectorAll('button')].map(b=>(b.innerText||'').trim()).slice(0,20)});
      save.click();
      return JSON.stringify({ok:'saved'});
    })()
    """
    save_out = run_js(js_save)
    time.sleep(2)
    return {"vid": vid, "song": song, "open": out, "fill": fill_out, "save": save_out}


def main() -> None:
    results = []
    for vid, song in VIDEOS:
        if song == "Schmerz":
            # already done manually
            results.append({"vid": vid, "song": song, "skip": True})
            continue
        print(f"Editing {song} ({vid})...")
        try:
            results.append(edit_one(vid, song))
        except Exception as e:
            results.append({"vid": vid, "song": song, "error": str(e)})
    print(json.dumps(results, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()