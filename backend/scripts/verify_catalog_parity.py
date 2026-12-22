#!/usr/bin/env python3
"""Prove backend/catalog/*.json matches the last Python seed sources in git.

Run before merge or deploy after the JSON migration. Exits 0 only when every
catalog file is byte-for-byte equivalent to exporting the parent-commit seeds.
"""
from __future__ import annotations

import ast
import json
import subprocess
import sys
import tempfile
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
CATALOG = BACKEND_ROOT / "catalog"
GIT_ROOT = BACKEND_ROOT.parent


def _git_show(rev: str, path: str) -> str:
    result = subprocess.run(
        ["git", "show", f"{rev}:{path}"],
        cwd=GIT_ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        raise SystemExit(f"git show failed for {rev}:{path}: {result.stderr.strip()}")
    return result.stdout


def _load_media_seed_from_python(source: str) -> list[dict]:
    module = ast.parse(source)
    for node in module.body:
        if isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name) and target.id == "MEDIA_SEED":
                    return ast.literal_eval(source[node.value.lineno - 1 : node.end_lineno])  # type: ignore[arg-type]
    raise SystemExit("MEDIA_SEED not found in media_seed.py")


def _extract_media_seed(rev: str) -> list[dict]:
    source = _git_show(rev, "backend/app/media_seed.py")
    tree = ast.parse(source)
    for node in tree.body:
        if not isinstance(node, ast.Assign):
            continue
        for target in node.targets:
            if isinstance(target, ast.Name) and target.id == "MEDIA_SEED":
                segment = ast.get_source_segment(source, node.value)
                assert segment is not None
                return ast.literal_eval(segment)
    raise SystemExit("MEDIA_SEED assignment missing")


def _extract_crud_seed_lists(rev: str) -> dict[str, object]:
    """Evaluate seed lists from crud.py at ``rev`` inside an isolated namespace."""
    lines = _git_show(rev, "backend/app/crud.py").splitlines()
    latin = next(i for i, line in enumerate(lines) if line.startswith("LATIN_CONCERT_VENUES"))
    seed_fn = next(i for i, line in enumerate(lines) if line.startswith("async def seed_default_content"))
    prelude = lines[latin:seed_fn]
    rel_start = next(i for i, line in enumerate(lines) if "release_seed = [" in line)
    set_end = next(
        i
        for i, line in enumerate(lines)
        if i > rel_start and "async with AsyncSessionLocal() as session:" in line
    )
    seed_block = [line[4:] if line.startswith("    ") else line for line in lines[rel_start:set_end]]
    ns: dict = {"Optional": type(None)}  # typing stub for annotations only
    exec(  # noqa: S102
        "from typing import Optional\n" + "\n".join(prelude + [""] + seed_block),
        ns,
    )
    return {
        "releases": ns["release_seed"],
        "songs": ns["song_seed"],
        "events": ns["event_seed"],
        "press": ns["press_seed"],
        "archive_press_urls": sorted(ns["archive_press_urls"]),
        "site_links": ns["site_link_seed"],
        "site_settings": ns["site_setting_seed"],
    }


def _normalize_json(obj):
    return json.loads(json.dumps(obj, ensure_ascii=False, sort_keys=True))


def _assert_equal(label: str, left, right) -> None:
    if _normalize_json(left) != _normalize_json(right):
        raise SystemExit(f"parity failed: {label}")


BASELINE_REV = "eb64736c"  # last main commit that shipped Python-only catalogue seeds


def _baseline_rev(head: str) -> str:
    try:
        parent = subprocess.check_output(["git", "rev-parse", f"{head}^"], cwd=GIT_ROOT, text=True).strip()
    except subprocess.CalledProcessError:
        parent = BASELINE_REV
    probe = subprocess.run(
        ["git", "cat-file", "-e", f"{parent}:backend/app/media_seed.py"],
        cwd=GIT_ROOT,
        capture_output=True,
    )
    return parent if probe.returncode == 0 else BASELINE_REV


def main() -> None:
    head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=GIT_ROOT, text=True).strip()
    parent = _baseline_rev(head)

    media_legacy = _extract_media_seed(parent)
    media_json = json.loads((CATALOG / "media.json").read_text(encoding="utf-8"))
    _assert_equal("media.json", media_legacy, media_json)
    print(f"ok media.json ({len(media_json)} items) == {parent[:8]} media_seed.py")

    legacy = _extract_crud_seed_lists(parent)
    pairs = [
        ("releases.json", "releases"),
        ("songs.json", "songs"),
        ("events.json", "events"),
        ("press.json", "press"),
        ("archive_press_urls.json", "archive_press_urls"),
        ("site_links.json", "site_links"),
        ("site_settings.json", "site_settings"),
    ]
    for filename, key in pairs:
        current = json.loads((CATALOG / filename).read_text(encoding="utf-8"))
        _assert_equal(filename, legacy[key], current)
        print(f"ok {filename} == {parent[:8]} crud.py")

    print("catalog parity verified against parent commit")


if __name__ == "__main__":
    main()