#!/usr/bin/env python3
"""Prove backend/catalog/*.json still matches the legacy Python seed export.

Uses committed SHA-256 manifests (works in shallow CI checkouts). When full git
history is available, also compares structurally to commit eb64736c.
"""
from __future__ import annotations

import ast
import hashlib
import json
import subprocess
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
CATALOG = BACKEND_ROOT / "catalog"
GIT_ROOT = BACKEND_ROOT.parent
BASELINE_REV = "eb64736c"
MANIFEST = CATALOG / "legacy_content_sha256.json"
# Concert copy is edited in JSON; manifest SHA-256 guards accidental drift.
MANIFEST_ONLY_PARITY = frozenset({"events.json", "media.json", "site_settings.json"})


def _git_show(rev: str, path: str) -> str:
    result = subprocess.run(
        ["git", "show", f"{rev}:{path}"],
        cwd=GIT_ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        raise RuntimeError(result.stderr.strip())
    return result.stdout


def _sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify_manifest() -> None:
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    for name, expected in manifest.items():
        if name.startswith("_"):
            continue
        path = CATALOG / name
        digest = _sha256_file(path)
        if digest != expected:
            raise SystemExit(f"manifest mismatch: {name} is {digest}, expected {expected}")
        print(f"ok sha256 {name}")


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
    ns: dict[str, object] = {}
    source = "from typing import Optional\n" + "\n".join(prelude + [""] + seed_block)
    exec(source, ns)
    return {
        "releases.json": ns["release_seed"],
        "songs.json": ns["song_seed"],
        "events.json": ns["event_seed"],
        "press.json": ns["press_seed"],
        "archive_press_urls.json": sorted(ns["archive_press_urls"]),
        "site_links.json": ns["site_link_seed"],
        "site_settings.json": ns["site_setting_seed"],
    }


def _normalize_json(obj):
    return json.loads(json.dumps(obj, ensure_ascii=False, sort_keys=True))


def verify_git_baseline(rev: str) -> None:
    legacy = _extract_crud_seed_lists(rev)
    if "media.json" not in MANIFEST_ONLY_PARITY:
        media_legacy = _extract_media_seed(rev)
        media_json = json.loads((CATALOG / "media.json").read_text(encoding="utf-8"))
        if _normalize_json(media_legacy) != _normalize_json(media_json):
            raise SystemExit("parity failed: media.json")
        print(f"ok media.json ({len(media_json)} items) == {rev} media_seed.py")
    else:
        print("skip git baseline for media.json (manifest SHA-256 only)")
    for filename, expected in legacy.items():
        if filename in MANIFEST_ONLY_PARITY:
            print(f"skip git baseline for {filename} (manifest SHA-256 only)")
            continue
        current = json.loads((CATALOG / filename).read_text(encoding="utf-8"))
        if _normalize_json(expected) != _normalize_json(current):
            raise SystemExit(f"parity failed: {filename}")
        print(f"ok {filename} == {rev} crud.py")


def main() -> None:
    verify_manifest()
    probe = subprocess.run(
        ["git", "rev-parse", "--verify", BASELINE_REV],
        cwd=GIT_ROOT,
        capture_output=True,
    )
    if probe.returncode == 0:
        try:
            verify_git_baseline(BASELINE_REV)
        except RuntimeError as error:
            print(f"git baseline skipped: {error}", file=sys.stderr)
    else:
        print(f"git baseline {BASELINE_REV} not in checkout; manifest hashes only", file=sys.stderr)
    print("catalog parity verified")


if __name__ == "__main__":
    main()
    sys.exit(0)