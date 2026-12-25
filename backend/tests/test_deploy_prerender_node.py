"""Tests for deploy/prerender-node.sh (issue #287)."""

from __future__ import annotations

import os
import stat
import subprocess
import textwrap
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
HELPER = REPO_ROOT / "deploy" / "prerender-node.sh"


def _write_executable(path: Path, body: str) -> None:
    path.write_text(body)
    path.chmod(path.stat().st_mode | stat.S_IEXEC)


def _mock_node(tmp_path: Path, name: str, major: int) -> Path:
    bindir = tmp_path / "bin"
    bindir.mkdir(exist_ok=True)
    _write_executable(
        bindir / name,
        textwrap.dedent(
            f"""\
            #!/bin/bash
            if [[ "${{1:-}}" == "-p" ]]; then
              echo {major}
              exit 0
            fi
            exec /usr/bin/false
            """
        ),
    )
    return bindir


def _run_helper(tmp_path: Path, body: str, *, path_prefix: str) -> subprocess.CompletedProcess[str]:
    runner = tmp_path / "run.sh"
    runner.write_text(
        textwrap.dedent(
            f"""\
            #!/bin/bash
            set -euo pipefail
            source "{HELPER}"
            {body}
            """
        )
    )
    runner.chmod(runner.stat().st_mode | stat.S_IEXEC)
    env = os.environ.copy()
    env["PATH"] = f"{path_prefix}:{env.get('PATH', '')}"
    return subprocess.run(
        [str(runner)],
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )


def test_select_prerender_node_prefers_node20_when_node_is_18(tmp_path: Path) -> None:
    bindir = _mock_node(tmp_path, "node", 18)
    _mock_node(tmp_path, "node20", 20)
    result = _run_helper(
        tmp_path,
        "select_prerender_node",
        path_prefix=str(bindir),
    )
    assert result.returncode == 0
    assert result.stdout.strip().endswith("/node20")


def test_select_prerender_node_honors_prerender_node_override(tmp_path: Path) -> None:
    custom = tmp_path / "custom-node"
    _write_executable(
        custom,
        textwrap.dedent(
            """\
            #!/bin/bash
            if [[ "${1:-}" == "-p" ]]; then echo 22; exit 0; fi
            exit 1
            """
        ),
    )
    runner = tmp_path / "run.sh"
    runner.write_text(
        textwrap.dedent(
            f"""\
            #!/bin/bash
            set -euo pipefail
            export PRERENDER_NODE="{custom}"
            source "{HELPER}"
            select_prerender_node
            """
        )
    )
    runner.chmod(runner.stat().st_mode | stat.S_IEXEC)
    result = subprocess.run([str(runner)], capture_output=True, text=True, check=False)
    assert result.returncode == 0
    assert result.stdout.strip() == str(custom)


def test_node_meets_prerender_minimum_requires_major_20(tmp_path: Path) -> None:
    bindir = _mock_node(tmp_path, "node", 18)
    fail = _run_helper(
        tmp_path,
        'node_meets_prerender_minimum "$(command -v node)" && echo yes || echo no',
        path_prefix=str(bindir),
    )
    assert fail.stdout.strip() == "no"

    bindir20 = _mock_node(tmp_path, "node", 20)
    ok = _run_helper(
        tmp_path,
        'node_meets_prerender_minimum "$(command -v node)" && echo yes || echo no',
        path_prefix=str(bindir20),
    )
    assert ok.stdout.strip() == "yes"
