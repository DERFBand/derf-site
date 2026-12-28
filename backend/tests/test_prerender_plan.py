"""Smoke tests for frontend/scripts/prerender-plan.mjs."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
PLAN = REPO_ROOT / "frontend" / "scripts" / "prerender-plan.mjs"


def test_prerender_plan_module_loads() -> None:
    script = """
import { hubUrlPaths, planPrerenderPaths } from './frontend/scripts/prerender-plan.mjs';
const hubs = hubUrlPaths();
const planned = planPrerenderPaths(['/ru','/ru/music/x'], {
  buildId: 'a',
  catalogDigest: 'd',
  incremental: true,
  outDir: '.',
  state: null,
});
console.log(JSON.stringify({ hubCount: hubs.length, planned }));
"""
    completed = subprocess.run(
        ["node", "--input-type=module", "-e", script],
        cwd=REPO_ROOT,
        check=True,
        capture_output=True,
        text=True,
    )
    payload = json.loads(completed.stdout.strip())
    assert payload["hubCount"] >= 20
    assert "/ru" in payload["planned"]


def test_prerender_job_script_exists() -> None:
    job = REPO_ROOT / "deploy" / "prerender-job.sh"
    text = job.read_text(encoding="utf-8")
    assert "prerender.mjs" in text
    assert "--incremental" in text
    assert "rsync" in text
