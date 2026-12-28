from __future__ import annotations

import os
import stat
import subprocess
import textwrap
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
SCRIPT = REPO_ROOT / "deploy" / "derfband.sh"


def _write_executable(path: Path, body: str) -> None:
    path.write_text(body)
    path.chmod(path.stat().st_mode | stat.S_IEXEC)


def _git(cwd: Path, *args: str) -> None:
    subprocess.run(
        ["git", "-c", "user.name=Deploy Test", "-c", "user.email=deploy@example.com", *args],
        cwd=cwd,
        check=True,
        capture_output=True,
        text=True,
    )


def _seed_tree(root: Path) -> None:
    deploy = root / "deploy"
    deploy.mkdir(parents=True, exist_ok=True)
    for name in ("prerender-node.sh", "prerender-job.sh"):
        (deploy / name).write_text((REPO_ROOT / "deploy" / name).read_text())
    (root / ".gitignore").write_text("frontend/node_modules/\n")
    (root / "backend").mkdir(parents=True)
    (root / "backend" / "requirements.txt").write_text("fastapi==0.95.2\n")
    frontend = root / "frontend"
    (frontend / "src").mkdir(parents=True)
    (frontend / "public").mkdir()
    (frontend / "src" / "pages").mkdir()
    (frontend / "src" / "pages" / "index.js").write_text(
        "export default function Home() { return null }\n"
    )
    (frontend / "public" / "favicon.ico").write_bytes(b"ico")
    (frontend / "package.json").write_text('{"name":"derf-frontend","private":true}\n')
    (frontend / "package-lock.json").write_text("{}\n")
    (frontend / "jest.config.js").write_text("module.exports = {}\n")
    (frontend / "jest.setup.js").write_text("\n")
    (frontend / "next.config.js").write_text(
        "const { i18n } = require('./next-i18next.config')\n"
        "module.exports = { reactStrictMode: true, i18n }\n"
    )
    (frontend / "next-i18next.config.js").write_text(
        "module.exports = { i18n: { defaultLocale: 'en', locales: ['en'] } }\n"
    )
    (frontend / "postcss.config.js").write_text("module.exports = {}\n")
    (frontend / "tailwind.config.js").write_text("module.exports = {}\n")
    (frontend / "scripts").mkdir()
    (frontend / "scripts" / ".gitkeep").write_text("")
    (frontend / ".next").mkdir()
    (frontend / ".next" / "server").mkdir()
    (frontend / ".next" / "server" / "next-font-manifest.json").write_text("{}\n")
    (frontend / ".next" / "BUILD_ID").write_text("live-build\n")
    (frontend / ".next" / "build-manifest.json").write_text("{}\n")
    (frontend / "node_modules").mkdir()
    (frontend / "node_modules" / "next").mkdir()
    (root / "frontend" / ".env.local").write_text("NEXT_PUBLIC_API_URL=https://derfband.com\n")
    venv_bin = root / "backend" / "venv" / "bin"
    venv_bin.mkdir(parents=True)
    _write_executable(venv_bin / "pip", "#!/bin/bash\nexit 0\n")
    _write_executable(venv_bin / "python", "#!/bin/bash\nexit 0\n")


def _prepare_repos(tmp_path: Path) -> tuple[Path, Path]:
    origin = tmp_path / "origin"
    origin.mkdir()
    _git(origin, "init", "-b", "main")
    _seed_tree(origin)
    _git(origin, "add", "-A")
    _git(origin, "commit", "-m", "live site")
    server = tmp_path / "server"
    subprocess.run(
        ["git", "clone", str(origin), str(server)], check=True, capture_output=True, text=True
    )
    (origin / "frontend" / "src" / "pages" / "index.js").write_text(
        "export default function Home() { return 'next' }\n"
    )
    _git(origin, "add", "-A")
    _git(origin, "commit", "-m", "next site")
    subprocess.run(
        ["git", "-C", str(server), "remote", "set-url", "origin", str(origin)], check=True
    )
    return origin, server


def _install_mocks(tmp_path: Path) -> Path:
    mock_bin = tmp_path / "bin"
    mock_bin.mkdir()
    state = tmp_path / "state"
    state.mkdir()
    (state / "frontend").write_text("active\n")
    (state / "backend").write_text("active\n")
    log = state / "systemctl.log"
    log.write_text("")
    build_probe = state / "frontend-during-build"
    meminfo = tmp_path / "meminfo"
    meminfo.write_text("MemAvailable:    2500000 kB\n")

    _write_executable(
        mock_bin / "id",
        '#!/bin/bash\nif [[ "${1:-}" == "-u" ]]; then echo 0; else /usr/bin/id "$@"; fi\n',
    )
    _write_executable(
        mock_bin / "systemctl",
        textwrap.dedent(
            f"""\
            #!/bin/bash
            echo "$@" >> "{log}"
            unit=""
            action="$1"
            shift || true
            for arg in "$@"; do
              case "$arg" in
                derf-frontend|derf-frontend.service) unit=frontend ;;
                derf-backend|derf-backend.service) unit=backend ;;
              esac
            done
            case "$action" in
              stop) [[ -n "$unit" ]] && echo inactive > "{state}/$unit" ;;
              start|restart|reset-failed)
                if [[ "$action" != "reset-failed" && -n "$unit" ]]; then
                  echo active > "{state}/$unit"
                fi
                ;;
            esac
            exit 0
            """
        ),
    )
    _write_executable(
        mock_bin / "node20",
        textwrap.dedent(
            """\
            #!/bin/bash
            if [[ "${1:-}" == "-p" ]]; then
              echo 20
              exit 0
            fi
            exec "$(dirname "$0")/node" "$@"
            """
        ),
    )
    _write_executable(
        mock_bin / "node",
        textwrap.dedent(
            """\
            #!/bin/bash
            if [[ "${1:-}" == "-p" ]]; then
              echo 20
              exit 0
            fi
            if [[ "$(basename "${1:-}")" == "npm" ]]; then
              shift
              exec "$(dirname "$0")/npm" "$@"
            fi
            exit 0
            """
        ),
    )
    _write_executable(
        mock_bin / "npm",
        textwrap.dedent(
            f"""\
            #!/bin/bash
            if [[ "$1" == "ci" ]]; then
              mkdir -p node_modules/next
              exit 0
            fi
            if [[ "$1" == "run" && "$2" == "build" ]]; then
              cat "{state}/frontend" > "{build_probe}"
              if [[ "${{DERF_TEST_BUILD_FAIL:-}}" == "1" ]]; then
                exit 1
              fi
              if [[ "${{DERF_TEST_SKIP_NEXT:-}}" == "1" ]]; then
                exit 0
              fi
              mkdir -p .next/server
              echo built > .next/BUILD_ID
              echo '{{}}' > .next/server/next-font-manifest.json
              exit 0
            fi
            exit 0
            """
        ),
    )
    _write_executable(
        mock_bin / "systemd-run",
        textwrap.dedent(
            f"""\
            #!/bin/bash
            echo "$@" >> "{state}/systemd-run.log"
            while [[ $# -gt 0 ]]; do
              case "$1" in
                --scope|--quiet|--collect) shift ;;
                -p|--property) shift 2 ;;
                --) shift; break ;;
                *) break ;;
              esac
            done
            exec "$@"
            """
        ),
    )
    _write_executable(mock_bin / "chown", "#!/bin/bash\nexit 0\n")
    _write_executable(mock_bin / "sudo", "#!/bin/bash\nexit 0\n")
    _write_executable(
        mock_bin / "curl",
        textwrap.dedent(
            f"""\
            #!/bin/bash
            frontend="$(cat "{state}/frontend")"
            args="$*"
            if [[ "$args" == *"/assets/logo.png"* ]]; then
              printf 'HTTP/1.1 200 OK\\r\\nContent-Type: image/png\\r\\n\\r\\n'
              exit 0
            fi
            if [[ "$args" == *"www.derfband.com:8443"* ]]; then
              printf 'HTTP/1.1 301 Moved Permanently\\r\\nLocation: https://derfband.com/ru\\r\\n\\r\\n'
              exit 0
            fi
            if [[ "$args" == *"/assets/missing-derf-picture.jpg"* ]]; then
              printf 'HTTP/1.1 404 Not Found\\r\\nContent-Type: text/html\\r\\n\\r\\n'
              exit 0
            fi
            if [[ "$args" == *"derfband.com:8443/ru"* && "$args" != *"-D -"* ]]; then
              printf '<html data-prerender-ready=\"true\"></html>'
              exit 0
            fi
            if [[ "$args" == *"-D -"* ]]; then
              if [[ "$frontend" == "active" ]]; then
                printf 'HTTP/1.1 200 OK\\r\\nX-Powered-By: Next.js\\r\\n\\r\\n'
                exit 0
              fi
              printf 'HTTP/1.1 200 OK\\r\\n\\r\\n'
              exit 0
            fi
            if [[ "$frontend" != "active" && "$args" == *"127.0.0.1:3000"* ]]; then
              exit 1
            fi
            exit 0
            """
        ),
    )
    _write_executable(
        mock_bin / "df",
        (
            "#!/bin/bash\necho 'Filesystem 1024-blocks Used Available Capacity Mounted'\n"
            "echo '/dev/disk 10000000 1 9000000 1% /'\n"
        ),
    )
    _write_executable(
        mock_bin / "flock",
        (
            "#!/bin/bash\nwhile [[ $# -gt 0 ]]; do\n"
            '  case "$1" in\n    -n|-u) shift ;;\n    *) shift ;;\n  esac\n'
            "done\nexit 0\n"
        ),
    )
    return mock_bin


def _script_for_sandbox(tmp_path: Path, server: Path) -> Path:
    build = tmp_path / "build"
    snap = tmp_path / "snap"
    nginx = tmp_path / "nginx-site"
    nginx.write_text(
        "server {\n"
        "  listen 8443;\n"
        "  location /api/v1/ws/ { proxy_pass http://127.0.0.1:8000; }\n"
        "}\n",
    )
    meminfo = tmp_path / "meminfo"
    lock_file = tmp_path / "derfband-deploy.lock"
    prerender_root = tmp_path / "derf-prerender"
    text = SCRIPT.read_text()
    replacements = {
        "ROOT=/var/www/derf-site": f"ROOT={server}",
        "NGINX_SITE=/etc/nginx/sites-available/derf-tls": f"NGINX_SITE={nginx}",
        "BUILD=/var/tmp/derf-build": f"BUILD={build}",
        "SNAP=/var/tmp/derf-snap": f"SNAP={snap}",
        "LOCK_FILE=/run/lock/derfband-deploy.lock": f"LOCK_FILE={lock_file}",
        'PRERENDER_ROOT="${PRERENDER_ROOT:-/var/www/derf-prerender}"': (
            f"PRERENDER_ROOT={prerender_root}"
        ),
        "cd /var/www/derf-site/backend": f"cd {server}/backend",
    }
    for old, new in replacements.items():
        if old not in text:
            msg = f"deploy script no longer contains {old}"
            raise AssertionError(msg)
        text = text.replace(old, new)
    if "MEMINFO=/proc/meminfo" not in text:
        msg = "deploy script no longer contains MEMINFO=/proc/meminfo"
        raise AssertionError(msg)
    text = text.replace("MEMINFO=/proc/meminfo", f"MEMINFO={meminfo}")
    sandbox = tmp_path / "derfband.sh"
    sandbox.write_text(text)
    sandbox.chmod(sandbox.stat().st_mode | stat.S_IEXEC)
    return sandbox


def _run_deploy(
    tmp_path: Path,
    *,
    build_fail: bool = False,
    skip_next: bool = False,
    available_kb: int = 2500000,
) -> tuple[subprocess.CompletedProcess[str], Path]:
    _, server = _prepare_repos(tmp_path)
    mock_bin = _install_mocks(tmp_path)
    (tmp_path / "meminfo").write_text(f"MemAvailable:    {available_kb} kB\n")
    sandbox = _script_for_sandbox(tmp_path, server)
    env = os.environ.copy()
    env["PATH"] = f"{mock_bin}:{env['PATH']}"
    env["CONFIRM"] = "1"
    if build_fail:
        env["DERF_TEST_BUILD_FAIL"] = "1"
    if skip_next:
        env["DERF_TEST_SKIP_NEXT"] = "1"
    result = subprocess.run(
        ["bash", str(sandbox)],
        cwd=tmp_path,
        env=env,
        capture_output=True,
        text=True,
    )
    return result, server


def test_build_keeps_the_live_frontend_running(tmp_path: Path) -> None:
    result, server = _run_deploy(tmp_path)
    probe = tmp_path / "state" / "frontend-during-build"
    assert probe.exists(), result.stdout + result.stderr
    assert probe.read_text().strip() == "active", result.stdout + result.stderr
    log = (tmp_path / "state" / "systemctl.log").read_text().splitlines()
    stop_indexes = [
        index for index, line in enumerate(log) if line.startswith("stop derf-frontend")
    ]
    assert stop_indexes, log
    assert result.returncode == 0, result.stdout + result.stderr
    assert (tmp_path / "state" / "frontend").read_text().strip() == "active"
    assert (server / "frontend" / ".next" / "BUILD_ID").read_text().strip() == "built"
    capped = (tmp_path / "state" / "systemd-run.log").read_text()
    assert "MemoryMax=" in capped
    assert "npm" in capped


def test_failed_build_leaves_the_live_frontend_running(tmp_path: Path) -> None:
    result, server = _run_deploy(tmp_path, build_fail=True)
    probe = tmp_path / "state" / "frontend-during-build"
    assert probe.exists(), result.stdout + result.stderr
    assert probe.read_text().strip() == "active", result.stdout + result.stderr
    assert result.returncode != 0
    assert (tmp_path / "state" / "frontend").read_text().strip() == "active"
    assert (server / "frontend" / ".next" / "BUILD_ID").read_text().strip() == "live-build"
    log = (tmp_path / "state" / "systemctl.log").read_text()
    assert "stop derf-frontend" not in log


def test_low_memory_aborts_without_stopping_the_live_frontend(tmp_path: Path) -> None:
    result, server = _run_deploy(tmp_path, available_kb=500000)
    assert result.returncode != 0
    assert "Aborting before the build." in result.stdout
    assert not (tmp_path / "state" / "frontend-during-build").exists()
    assert (tmp_path / "state" / "frontend").read_text().strip() == "active"
    assert (server / "frontend" / ".next" / "BUILD_ID").read_text().strip() == "live-build"
    log = (tmp_path / "state" / "systemctl.log").read_text()
    assert "stop derf-frontend" not in log


def test_failed_switch_restores_the_live_frontend_build(tmp_path: Path) -> None:
    result, server = _run_deploy(tmp_path, skip_next=True)
    probe = tmp_path / "state" / "frontend-during-build"
    assert probe.exists(), result.stdout + result.stderr
    assert probe.read_text().strip() == "active", result.stdout + result.stderr
    assert result.returncode != 0
    assert (server / "frontend" / ".next" / "BUILD_ID").read_text().strip() == "live-build"
    assert (tmp_path / "state" / "frontend").read_text().strip() == "active"
