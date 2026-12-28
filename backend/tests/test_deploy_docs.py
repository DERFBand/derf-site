"""Regression checks for deploy docs, nginx example, and systemd units (issue #9)."""

from __future__ import annotations

import json
import re
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
PAGES_DIR = REPO_ROOT / "frontend" / "src" / "pages"
FRONTEND_SRC = REPO_ROOT / "frontend" / "src"
NGINX_CONF = REPO_ROOT / "frontend" / "nginx.conf"
TLS_MEDIA_LOCATIONS = REPO_ROOT / "deploy" / "derf-tls-media.locations.conf"
TLS_ASSETS_LOCATIONS = REPO_ROOT / "deploy" / "derf-tls-assets.locations.conf"
TLS_WS_LOCATIONS = REPO_ROOT / "deploy" / "derf-tls-ws.locations.conf"
TLS_API_LOCATIONS = REPO_ROOT / "deploy" / "derf-tls-api.locations.conf"
TLS_WWW_SERVER = REPO_ROOT / "deploy" / "derf-tls-www.server.conf"
DEPLOY_SCRIPT = REPO_ROOT / "deploy" / "derfband.sh"
VERIFY_PROD_SEO = REPO_ROOT / "deploy" / "verify-prod-seo.sh"
WWW_REDIRECT = "return 301 https://YOUR_DOMAIN$request_uri;"
LIVE_WWW_REDIRECT = "return 301 https://derfband.com$request_uri;"
PUBLIC_ROOT = "/var/www/derf-site/frontend/public"
ROOT_README = REPO_ROOT / "README.md"
RUNBOOK_PROD = REPO_ROOT / "deploy" / "RUNBOOK-PROD.md"
DEPLOY_PROD_SKILL = REPO_ROOT / ".cursor" / "skills" / "derf-deploy-prod" / "SKILL.md"
FRONTEND_README = REPO_ROOT / "frontend" / "README_FRONTEND.md"
BACKEND_README = REPO_ROOT / "backend" / "app" / "README_BACKEND.md"
PACKAGE_JSON = REPO_ROOT / "frontend" / "package.json"
BACKEND_UNIT = REPO_ROOT / "systemd" / "derf-backend.service"
FRONTEND_UNIT = REPO_ROOT / "systemd" / "derf-frontend.service"
ENV_EXAMPLE = REPO_ROOT / ".env.example"

SKIP_PAGE_MODULES = frozenset({"_app.js", "robots.txt.js", "sitemap.xml.js"})
CLAIMED_UNUSED_STACK = (
    "App Router",
    "React Query",
    "Zustand",
    "TypeScript",
)
UNUSED_FRONTEND_PACKAGES = ("next-auth", "swr")
NOT_FOUND_PAGE = "404.js"


def parse_nginx_servers(config: str) -> tuple[str, ...]:
    """Return the body of each ``server`` block, without the surrounding braces."""
    servers: list[str] = []
    current: list[str] | None = None
    depth = 0
    for raw_line in config.splitlines():
        stripped = raw_line.strip()
        if current is None:
            if stripped == "server {":
                current = []
                depth = 1
            continue
        depth += stripped.count("{") - stripped.count("}")
        if depth == 0:
            servers.append("\n".join(current))
            current = None
            continue
        current.append(raw_line)
    return tuple(servers)


def read_nginx_server_name(block: str) -> str:
    """Return the ``server_name`` value from one nginx server body."""
    for raw_line in block.splitlines():
        stripped = raw_line.strip()
        if stripped.startswith("server_name ") and stripped.endswith(";"):
            return stripped[len("server_name ") : -1].strip()
    msg = "server_name missing from nginx server block"
    raise AssertionError(msg)


def parse_nginx_locations(config: str) -> dict[str, str]:
    """Map each ``location`` directive (including modifiers) to its block body."""
    locations: dict[str, str] = {}
    current: str | None = None
    body: list[str] = []
    depth = 0
    for raw_line in config.splitlines():
        stripped = raw_line.strip()
        if current is None:
            if stripped.startswith("location ") and stripped.endswith("{"):
                current = stripped[len("location ") : -1].strip()
                body = []
                depth = 1
            continue
        depth += stripped.count("{") - stripped.count("}")
        if depth == 0:
            locations[current] = "\n".join(body)
            current = None
            continue
        body.append(raw_line)
    return locations


def read_media_root_from_env_example() -> str:
    for line in ENV_EXAMPLE.read_text(encoding="utf-8").splitlines():
        if line.startswith("MEDIA_ROOT="):
            return line.split("=", 1)[1].strip().strip('"')
    msg = "MEDIA_ROOT missing from .env.example"
    raise AssertionError(msg)


def collect_documented_page_needles() -> tuple[str, ...]:
    needles: list[str] = []
    for path in sorted(PAGES_DIR.rglob("*.js")):
        if path.name in SKIP_PAGE_MODULES:
            continue
        relative = path.relative_to(PAGES_DIR).as_posix()
        if relative == NOT_FOUND_PAGE:
            needles.append("`404`")
            continue
        stem = relative[: -len(".js")]
        if stem == "index":
            needles.append("`/`")
            continue
        needles.append(f"`/{stem}`")
    return tuple(needles)


def read_frontend_source() -> str:
    chunks = [
        path.read_text(encoding="utf-8")
        for path in FRONTEND_SRC.rglob("*")
        if path.suffix in {".js", ".jsx"}
    ]
    return "\n".join(chunks)


def source_imports_package(source: str, package_name: str) -> bool:
    pattern = rf"""(?:from|require\()\s*['"]{re.escape(package_name)}(?:/[^'"]*)?['"]"""
    return re.search(pattern, source) is not None


def assert_proxies_to_next(block: str) -> None:
    assert "proxy_pass http://127.0.0.1:3000" in block
    assert "127.0.0.1:8000" not in block


def test_nginx_redirects_www_and_keeps_the_apex_site():
    servers = parse_nginx_servers(NGINX_CONF.read_text(encoding="utf-8"))
    by_name = {read_nginx_server_name(block): block for block in servers}

    www = by_name["www.YOUR_DOMAIN"]
    assert WWW_REDIRECT in www
    assert "proxy_pass" not in www
    assert "location " not in www

    apex = by_name["YOUR_DOMAIN"]
    assert "proxy_pass http://127.0.0.1:3000" in apex
    assert WWW_REDIRECT not in apex
    assert "www.YOUR_DOMAIN" not in apex


def test_tls_www_snippet_redirects_the_live_www_host():
    snippet = TLS_WWW_SERVER.read_text(encoding="utf-8")
    servers = parse_nginx_servers(snippet)
    assert len(servers) == 1
    www = servers[0]
    assert read_nginx_server_name(www) == "www.derfband.com"
    assert LIVE_WWW_REDIRECT in www
    assert "proxy_pass" not in www
    assert "location " not in www


def test_nginx_serves_next_pictures_and_proxies_api_websocket_and_media():
    locations = parse_nginx_locations(NGINX_CONF.read_text(encoding="utf-8"))
    media_root = read_media_root_from_env_example()

    assert_proxies_to_next(locations["/"])

    api = locations["/api/"]
    assert "proxy_pass http://127.0.0.1:8000" in api
    assert "OPTIONS" in api
    assert "limit_except" in api

    websocket = locations["/api/v1/ws/"]
    assert "proxy_pass http://127.0.0.1:8000" in websocket
    assert "Upgrade" in websocket
    assert "upgrade" in websocket

    assert_proxies_to_next(locations["= /media"])
    assert_proxies_to_next(locations["= /media/"])

    uploads = locations["^~ /media/"]
    assert f"alias {media_root}/;" in uploads
    assert "proxy_pass" not in uploads

    pictures = locations["^~ /assets/"]
    assert f"root {PUBLIC_ROOT};" in pictures
    assert "proxy_pass" not in pictures
    assert "alias" not in pictures


def normalized_location_body(body: str) -> tuple[str, ...]:
    return tuple(line.strip() for line in body.splitlines() if line.strip())


def test_tls_media_snippet_matches_nginx_media_locations():
    nginx = parse_nginx_locations(NGINX_CONF.read_text(encoding="utf-8"))
    snippet = parse_nginx_locations(
        TLS_MEDIA_LOCATIONS.read_text(encoding="utf-8"),
    )
    for key in ("= /media", "= /media/", "^~ /media/"):
        assert normalized_location_body(nginx[key]) == normalized_location_body(
            snippet[key],
        ), key


def test_tls_assets_snippet_matches_nginx_assets_location():
    nginx = parse_nginx_locations(NGINX_CONF.read_text(encoding="utf-8"))
    snippet = parse_nginx_locations(
        TLS_ASSETS_LOCATIONS.read_text(encoding="utf-8"),
    )
    assert normalized_location_body(nginx["^~ /assets/"]) == normalized_location_body(
        snippet["^~ /assets/"],
    )


def test_deploy_script_serializes_deploys_with_a_file_lock():
    script = DEPLOY_SCRIPT.read_text(encoding="utf-8")
    assert "flock" in script
    assert "derfband-deploy.lock" in script
    assert "release_deploy_lock" in script
    assert "acquire_deploy_lock" in script


def test_deploy_script_can_refresh_prerender_snapshots():
    script = DEPLOY_SCRIPT.read_text(encoding="utf-8")
    assert "frontend/scripts" in script
    assert "sync_prerender_snapshots" in script
    assert "/var/www/derf-prerender" in script
    assert "SKIP_PRERENDER" in script
    assert "PRERENDER_MODE" in script
    assert "prerender-job.sh" in script
    assert "load_prerender_node_helpers" in script
    assert "select_prerender_node" in script
    assert "playwright install chromium >/dev/null" not in script
    assert 'PATH="${prerender_path}" PRERENDER_API_URL=http://127.0.0.1:8000' not in script
    prerender_job = REPO_ROOT / "deploy" / "prerender-job.sh"
    assert prerender_job.is_file()
    assert "--incremental" in prerender_job.read_text(encoding="utf-8")
    prerender_helper = REPO_ROOT / "deploy" / "prerender-node.sh"
    assert prerender_helper.is_file()
    assert "PRERENDER_MIN_NODE_MAJOR" in prerender_helper.read_text(encoding="utf-8")


def test_deploy_script_warns_when_prerender_output_is_empty():
    script = DEPLOY_SCRIPT.read_text(encoding="utf-8")
    assert "snapshot_count" in script
    assert "warn_empty_prerender_root" in script
    assert "no prerender HTML yet" in script
    assert "verify-prod-seo.sh" in script


def test_deploy_script_builds_frontend_with_node20_and_omits_dev_dependencies():
    script = DEPLOY_SCRIPT.read_text(encoding="utf-8")
    assert "BUILD_NODE" in script
    assert "select_prerender_node" in script
    assert "--omit=dev" in script
    assert 'pip" install -q' in script


def test_deploy_script_does_not_warn_empty_prerender_after_background_start():
    script = DEPLOY_SCRIPT.read_text(encoding="utf-8")
    assert "Prerender job started in background" in script
    tail = script.split("Prerender job started in background", 1)[1]
    assert "warn_empty_prerender_root" not in tail.split("sync_prerender_snapshots", 1)[0]


def test_prerender_job_installs_playwright_when_dev_dependencies_omitted():
    job = (REPO_ROOT / "deploy" / "prerender-job.sh").read_text(encoding="utf-8")
    assert "omit=dev" in job.lower() or "devDependencies" in job
    assert "playwright@^1.66.1" in job


def test_verify_prod_seo_script_checks_snapshots_and_public_html():
    script = VERIFY_PROD_SEO.read_text(encoding="utf-8")
    assert "index.html" in script
    assert "ru/index.html" in script
    assert "data-prerender-ready" in script
    assert "CHECK_PUBLIC_HTML" in script


def test_deploy_script_requires_nginx_to_redirect_www():
    script = DEPLOY_SCRIPT.read_text(encoding="utf-8")
    assert "https://www.derfband.com:8443/ru" in script
    assert "https://derfband.com/ru" in script
    assert "deploy/derf-tls-www.server.conf" in script


def test_deploy_script_requires_nginx_to_serve_picture_files():
    script = DEPLOY_SCRIPT.read_text(encoding="utf-8")
    assert "https://derfband.com:8443/assets/logo.png" in script
    assert "content-type: image/png" in script
    assert "https://derfband.com:8443/assets/missing-derf-picture.jpg" in script
    assert "is still served by Next.js" in script
    assert "deploy/derf-tls-assets.locations.conf" in script


def test_tls_ws_snippet_matches_nginx_websocket_location():
    nginx = parse_nginx_locations(NGINX_CONF.read_text(encoding="utf-8"))
    snippet = parse_nginx_locations(TLS_WS_LOCATIONS.read_text(encoding="utf-8"))
    key = "/api/v1/ws/"
    assert normalized_location_body(nginx[key]) == normalized_location_body(snippet[key])


def test_tls_api_snippet_matches_nginx_api_location():
    nginx = parse_nginx_locations(NGINX_CONF.read_text(encoding="utf-8"))
    snippet = parse_nginx_locations(TLS_API_LOCATIONS.read_text(encoding="utf-8"))
    assert normalized_location_body(nginx["/api/"]) == normalized_location_body(
        snippet["/api/"],
    )


def test_deploy_script_requires_api_options_preflight():
    script = DEPLOY_SCRIPT.read_text(encoding="utf-8")
    assert "OPTIONS" in script
    assert "deploy/derf-tls-api.locations.conf" in script
    assert "/api/v1/content/home" in script


def test_root_readme_lists_every_page_and_public_architecture():
    readme = ROOT_README.read_text(encoding="utf-8")
    for needle in collect_documented_page_needles():
        assert needle in readme, needle

    assert "<<<<<<<" not in readme
    assert ">>>>>>>" not in readme
    assert "vpn" not in readme.casefold()
    assert "ssh vps" not in readme.lower()
    assert "deploy/RUNBOOK-PROD.md" in readme
    assert "derf-tls" in readme
    assert "process-local dictionary" in readme
    assert "does not use `REDIS_URL`" in readme
    assert "GNU General Public License" in readme
    assert "proxy_pass http://127.0.0.1:8000" not in readme
    assert "/srv/derf-backend" not in readme
    for claim in CLAIMED_UNUSED_STACK:
        assert claim not in readme


def test_deploy_prod_skill_has_no_literal_ssh_target():
    skill = DEPLOY_PROD_SKILL.read_text(encoding="utf-8")
    lower = skill.lower()
    assert "2234" not in skill
    assert "distort" not in lower
    assert "ssh vps" not in lower
    assert "PROD_SSH" in skill


def test_runbook_prod_documents_operator_deploy_and_nginx_layout():
    runbook = RUNBOOK_PROD.read_text(encoding="utf-8")
    lower = runbook.lower()
    assert "distort" not in lower
    assert "2234" not in runbook
    assert "ssh vps" not in lower
    assert "scp deploy/" not in lower
    assert "derf-deploy-prod" in runbook
    assert "CONFIRM=1" in runbook
    assert "vpn" not in runbook.casefold()
    assert "derf-tls-prerender.locations.conf" in runbook
    assert "/var/www/derf-prerender" in runbook
    assert "Node.js 20" in runbook
    assert "deploy/prerender-node.sh" in runbook
    assert "One-time nginx merge for prerender HTML" in runbook
    assert "verify-prod-seo.sh" in runbook
    assert "location /` serves prerender snapshots" in runbook
    assert "location /api/` proxies to FastAPI on port 8000" in runbook
    assert "location /api/v1/ws/` proxies the websocket to FastAPI" in runbook
    assert "location = /media`" in runbook
    assert "location ^~ /media/` serves uploaded files from `MEDIA_ROOT`" in runbook
    assert "location ^~ /assets/` serves pictures from `frontend/public`" in runbook
    assert "www.derfband.com` redirects to the matching `https://derfband.com` URL" in runbook
    assert "deploy/derf-tls-www.server.conf" in runbook


def test_frontend_readme_matches_pages_router_and_existing_routes():
    readme = FRONTEND_README.read_text(encoding="utf-8")
    for needle in collect_documented_page_needles():
        assert needle in readme, needle

    assert "Pages Router" in readme
    assert "Those page modules are not in this tree" not in readme
    for claim in CLAIMED_UNUSED_STACK:
        assert claim not in readme
    assert "src/\n  app/" not in readme


def test_backend_readme_points_the_proxy_at_next_not_uvicorn_root():
    readme = BACKEND_README.read_text(encoding="utf-8")
    assert "Next.js site on `/`" in readme
    assert "MEDIA_ROOT" in readme
    assert "/assets/" in readme
    assert "proxy / to uvicorn" not in readme.lower()
    assert "/srv/derf-backend" not in readme
    assert "deploy/derf-tls-www.server.conf" in readme or "deploy/derf-tls-*.conf" in readme
    assert "deploy/RUNBOOK-PROD.md" in readme


def test_unused_frontend_packages_are_absent_unless_imported():
    package = json.loads(PACKAGE_JSON.read_text(encoding="utf-8"))
    declared = set(package.get("dependencies", {})) | set(
        package.get("devDependencies", {}),
    )
    source = read_frontend_source()
    for package_name in UNUSED_FRONTEND_PACKAGES:
        imported = source_imports_package(source, package_name)
        if imported:
            assert package_name in declared
        else:
            assert package_name not in declared


def test_systemd_units_use_the_backend_and_frontend_trees():
    backend_unit = BACKEND_UNIT.read_text(encoding="utf-8")
    frontend_unit = FRONTEND_UNIT.read_text(encoding="utf-8")
    assert "/srv/derf-backend" not in backend_unit
    assert "/srv/derf-backend" not in frontend_unit
    assert "WorkingDirectory=/var/www/derf-site/backend" in backend_unit
    assert "WorkingDirectory=/var/www/derf-site/frontend" in frontend_unit
    assert "uvicorn app.main:app" in backend_unit
    assert "next start" in frontend_unit
    assert "-p 3000" in frontend_unit
