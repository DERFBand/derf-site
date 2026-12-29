"""Short-form upload clients, caption schema, and CLI (issue #232)."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from urllib.parse import unquote

import httpx
import pytest
from upload_short.caption import Caption, load_caption
from upload_short.cli import main
from upload_short.errors import UploadError
from upload_short.instagram import InstagramReelsClient
from upload_short.publish import upload_short
from upload_short.tiktok import TikTokClient
from upload_short.vk import VkClipsClient
from upload_short.youtube import YoutubeShortsClient

REPO_ROOT = Path(__file__).resolve().parents[2]
TOOL_ROOT = REPO_ROOT / "tools" / "upload_short"
README = TOOL_ROOT / "README.md"
FIXTURES = TOOL_ROOT / "fixtures"
CLI = REPO_ROOT / "tools" / "upload-short"
SECRET_NAMES = (
    "YOUTUBE_CLIENT_ID",
    "YOUTUBE_CLIENT_SECRET",
    "YOUTUBE_REFRESH_TOKEN",
    "VK_UPLOAD_TOKEN",
    "INSTAGRAM_ACCESS_TOKEN",
    "INSTAGRAM_USER_ID",
    "TIKTOK_CLIENT_KEY",
    "TIKTOK_CLIENT_SECRET",
    "TIKTOK_REFRESH_TOKEN",
)
CAPTION = Caption(
    title="D.E.R.F. — Schmerz",
    description="Live fragment from the concert video.",
    full_video="https://vk.com/video-211531138_456239141",
)


@pytest.fixture(autouse=True)
def _stub_video_probe(monkeypatch):
    """Live YouTube/Instagram validation must not require real ffmpeg in unit tests."""

    def fake(video: Path) -> tuple[int, int, float]:
        name = Path(video).name.lower()
        if "-ig-square" in name:
            return (1080, 1080, 30.0)
        return (1080, 1920, 30.0)

    monkeypatch.setattr("upload_short.files._probe_video_geometry", fake)


def write_mp4(path: Path) -> Path:
    """Write a tiny placeholder MP4 for upload tests."""
    path.write_bytes(b"\x00\x00\x00\x18ftypmp42" + b"\x00" * 32)
    return path


def write_cover(path: Path) -> Path:
    """Write a tiny placeholder cover image for upload tests."""
    path.write_bytes(b"\xff\xd8\xff\xd9")
    return path


def caption_file(path: Path, caption: Caption = CAPTION) -> Path:
    """Write one caption JSON object."""
    path.write_text(
        json.dumps(
            {
                "title": caption.title,
                "description": caption.description,
                "full_video": caption.full_video,
            }
        ),
        encoding="utf-8",
    )
    return path


def fixture_payload(name: str) -> dict:
    """Load one recorded platform fixture."""
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


def json_response(
    payload: dict, status_code: int = 200, headers: dict | None = None
) -> httpx.Response:
    """Return an HTTP JSON response for a mock transport."""
    return httpx.Response(status_code, json=payload, headers=headers)


class ScriptedTransport(httpx.BaseTransport):
    """Replay a recorded list of HTTP responses and keep the requests."""

    def __init__(self, steps: list[dict]):
        self.steps = list(steps)
        self.requests: list[httpx.Request] = []

    def handle_request(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if not self.steps:
            msg = f"unexpected request {request.method} {request.url}"
            raise AssertionError(msg)
        step = self.steps.pop(0)
        assert request.method == step["method"], request.url
        assert step["url_contains"] in str(request.url), request.url
        headers = step.get("headers") or {}
        if "json" in step:
            return json_response(step["json"], step.get("status", 200), headers)
        return httpx.Response(
            step.get("status", 200), headers=headers, content=step.get("body", b"")
        )


def client_for(steps: list[dict]) -> tuple[httpx.Client, ScriptedTransport]:
    """Build an HTTP client that replays ``steps``."""
    transport = ScriptedTransport(steps)
    return httpx.Client(transport=transport), transport


def test_caption_requires_title_description_and_full_video(tmp_path):
    path = tmp_path / "caption.json"
    path.write_text(json.dumps({"title": "Schmerz", "description": "Live"}), encoding="utf-8")
    with pytest.raises(UploadError, match="full_video"):
        load_caption(path)
    loaded = load_caption(caption_file(path))
    assert loaded == CAPTION
    assert CAPTION.full_video in loaded.description_with_link
    assert CAPTION.full_video in loaded.social_caption


def test_caption_keeps_an_existing_full_video_link():
    caption = Caption(
        title="Schmerz",
        description="Watch https://vk.com/video-211531138_456239141",
        full_video="https://vk.com/video-211531138_456239141",
    )
    assert caption.description_with_link == caption.description
    assert caption.description_with_link.count(caption.full_video) == 1


def test_readme_documents_apps_scopes_and_secret_names():
    text = README.read_text(encoding="utf-8")
    for name in SECRET_NAMES:
        assert name in text
    for needle in (
        "youtube.upload",
        "UCJHF9n2ttP_5xfiY1W9QyaA",
        "211531138",
        "derf.band",
        "instagram_content_publish",
        "@derfmusic",
        "video.publish",
        "upload-short",
        "title",
        "description",
        "full_video",
    ):
        assert needle in text
    root = (REPO_ROOT / "README.md").read_text(encoding="utf-8")
    assert "tools/upload-short" in root


@pytest.mark.parametrize("platform", ["youtube", "vk", "instagram", "tiktok"])
def test_cli_dry_run_returns_url_and_id(tmp_path, platform, capsys):
    video = write_mp4(tmp_path / "clip.mp4")
    caption = caption_file(tmp_path / "caption.json")
    exit_code = main(
        [
            "--platform",
            platform,
            "--file",
            str(video),
            "--caption",
            str(caption),
            "--dry-run",
        ]
    )
    assert exit_code == 0
    payload = json.loads(capsys.readouterr().out)
    assert set(payload) >= {"url", "id"}
    assert payload["dry_run"] is True
    assert payload["platform"] == platform


def test_cli_refuses_an_unknown_platform_and_accepts_youtube(tmp_path, capsys):
    video = write_mp4(tmp_path / "clip.mp4")
    caption = caption_file(tmp_path / "caption.json")
    refused = main(
        ["--platform", "facebook", "--file", str(video), "--caption", str(caption), "--dry-run"]
    )
    assert refused == 2
    allowed = main(
        ["--platform", "youtube", "--file", str(video), "--caption", str(caption), "--dry-run"]
    )
    assert allowed == 0
    payload = json.loads(capsys.readouterr().out)
    assert payload["platform"] == "youtube"


def test_cli_refuses_a_missing_video_file(tmp_path):
    caption = caption_file(tmp_path / "caption.json")
    exit_code = main(
        [
            "--platform",
            "youtube",
            "--file",
            str(tmp_path / "missing.mp4"),
            "--caption",
            str(caption),
            "--dry-run",
        ]
    )
    assert exit_code == 2


def test_cli_script_prints_json(tmp_path):
    video = write_mp4(tmp_path / "clip.mp4")
    caption = caption_file(tmp_path / "caption.json")
    completed = subprocess.run(
        [
            sys.executable,
            str(CLI),
            "--platform",
            "tiktok",
            "--file",
            str(video),
            "--caption",
            str(caption),
            "--dry-run",
        ],
        check=False,
        capture_output=True,
        text=True,
        cwd=REPO_ROOT,
    )
    assert completed.returncode == 0, completed.stderr
    payload = json.loads(completed.stdout)
    assert payload["url"] == ""
    assert payload["id"] == ""


def test_live_upload_refuses_missing_secrets(tmp_path, monkeypatch):
    # Isolate from operator ~/.config/yutu and upload-short.env on the dev machine.
    monkeypatch.setenv("HOME", str(tmp_path))
    for name in SECRET_NAMES:
        monkeypatch.delenv(name, raising=False)
    video = write_mp4(tmp_path / "clip.mp4")
    caption = caption_file(tmp_path / "caption.json")
    exit_code = main(["--platform", "youtube", "--file", str(video), "--caption", str(caption)])
    assert exit_code == 2


def test_youtube_fixture_uploads_a_short_and_sets_the_cover(tmp_path):
    video = write_mp4(tmp_path / "clip.mp4")
    cover = write_cover(tmp_path / "cover.jpg")
    recorded = fixture_payload("youtube.json")
    http, transport = client_for(recorded["steps"])
    client = YoutubeShortsClient(
        http=http,
        client_id="client",
        client_secret="secret",
        refresh_token="refresh",
        poll_interval=0,
    )
    result = client.upload(video, CAPTION, cover)
    assert result.id == recorded["result"]["id"]
    assert result.url == recorded["result"]["url"]
    assert transport.steps == []
    start = transport.requests[1]
    body = json.loads(start.content)
    assert body["snippet"]["title"] == CAPTION.title
    assert CAPTION.full_video in body["snippet"]["description"]
    assert body["status"]["privacyStatus"] == "public"


def test_vk_fixture_publishes_a_community_clip(tmp_path):
    video = write_mp4(tmp_path / "clip.mp4")
    recorded = fixture_payload("vk.json")
    http, transport = client_for(recorded["steps"])
    client = VkClipsClient(http=http, access_token="token", group_id=211531138, poll_interval=0)
    result = client.upload(video, CAPTION)
    assert result.id == recorded["result"]["id"]
    assert result.url == recorded["result"]["url"]
    assert transport.steps == []
    create = transport.requests[0]
    assert "shortVideo.create" in str(create.url)
    assert "group_id=211531138" in str(create.url)
    assert CAPTION.full_video in unquote(str(create.url))


def test_instagram_fixture_publishes_a_reel(tmp_path):
    video = write_mp4(tmp_path / "clip.mp4")
    recorded = fixture_payload("instagram.json")
    http, transport = client_for(recorded["steps"])
    client = InstagramReelsClient(
        http=http,
        access_token="token",
        user_id="17841400000000000",
        poll_interval=0,
    )
    result = client.upload(video, CAPTION, "https://derfband.com/cover.jpg")
    assert result.id == recorded["result"]["id"]
    assert result.url == recorded["result"]["url"]
    assert transport.steps == []
    create = json.loads(transport.requests[0].content)
    assert create["media_type"] == "REELS"
    assert create["upload_type"] == "resumable"
    assert CAPTION.full_video in create["caption"]
    assert create["cover_url"] == "https://derfband.com/cover.jpg"


def test_instagram_refuses_a_local_cover_and_accepts_a_public_url(tmp_path):
    video = write_mp4(tmp_path / "clip.mp4")
    cover = write_cover(tmp_path / "cover.jpg")
    recorded = fixture_payload("instagram.json")
    http, _transport = client_for(recorded["steps"])
    client = InstagramReelsClient(
        http=http,
        access_token="token",
        user_id="17841400000000000",
        poll_interval=0,
    )
    with pytest.raises(UploadError, match="public"):
        client.upload(video, CAPTION, str(cover))
    http, transport = client_for(recorded["steps"])
    client = InstagramReelsClient(
        http=http,
        access_token="token",
        user_id="17841400000000000",
        poll_interval=0,
    )
    result = client.upload(video, CAPTION, "https://derfband.com/cover.jpg")
    assert result.url == recorded["result"]["url"]
    assert transport.steps == []


def test_tiktok_fixture_direct_posts_the_clip(tmp_path):
    video = write_mp4(tmp_path / "clip.mp4")
    recorded = fixture_payload("tiktok.json")
    http, transport = client_for(recorded["steps"])
    client = TikTokClient(
        http=http,
        client_key="key",
        client_secret="secret",
        refresh_token="refresh",
        poll_interval=0,
    )
    result = client.upload(video, CAPTION)
    assert result.id == recorded["result"]["id"]
    assert result.url == recorded["result"]["url"]
    assert transport.steps == []
    init = json.loads(transport.requests[2].content)
    assert init["source_info"]["source"] == "FILE_UPLOAD"
    assert CAPTION.full_video in init["post_info"]["title"]
    assert init["post_info"]["privacy_level"] == "PUBLIC_TO_EVERYONE"


@pytest.mark.parametrize(
    ("platform", "secrets", "cover_name"),
    [
        (
            "youtube",
            {
                "YOUTUBE_CLIENT_ID": "client",
                "YOUTUBE_CLIENT_SECRET": "secret",
                "YOUTUBE_REFRESH_TOKEN": "refresh",
            },
            "file",
        ),
        ("vk", {"VK_UPLOAD_TOKEN": "token"}, None),
        (
            "instagram",
            {"INSTAGRAM_ACCESS_TOKEN": "token", "INSTAGRAM_USER_ID": "17841400000000000"},
            "url",
        ),
        (
            "tiktok",
            {
                "TIKTOK_CLIENT_KEY": "key",
                "TIKTOK_CLIENT_SECRET": "secret",
                "TIKTOK_REFRESH_TOKEN": "refresh",
            },
            None,
        ),
    ],
)
def test_live_dispatch_uses_named_secrets_and_the_platform_client(
    tmp_path, monkeypatch, platform, secrets, cover_name
):
    video = write_mp4(tmp_path / "clip.mp4")
    if platform == "instagram":
        write_mp4(tmp_path / "clip-ig-square.mp4")
    recorded = fixture_payload(f"{platform}.json")
    http, transport = client_for(recorded["steps"])
    for name, value in secrets.items():
        monkeypatch.setenv(name, value)
    cover = None
    if cover_name == "file":
        cover = write_cover(tmp_path / "cover.jpg")
    elif cover_name == "url":
        cover = "https://derfband.com/cover.jpg"
    result = upload_short(platform, video, CAPTION, cover, http=http)
    assert result.id == recorded["result"]["id"]
    assert result.url == recorded["result"]["url"]
    assert transport.steps == []


def test_tiktok_refresh_stores_the_rotated_token(tmp_path, monkeypatch):
    video = write_mp4(tmp_path / "clip.mp4")
    token_file = tmp_path / "tiktok-token.json"
    recorded = fixture_payload("tiktok.json")
    http, transport = client_for(recorded["steps"])
    monkeypatch.setenv("TIKTOK_CLIENT_KEY", "key")
    monkeypatch.setenv("TIKTOK_CLIENT_SECRET", "secret")
    monkeypatch.setenv("TIKTOK_REFRESH_TOKEN", "refresh")
    monkeypatch.setenv("TIKTOK_TOKEN_FILE", str(token_file))
    result = upload_short("tiktok", video, CAPTION, http=http)
    assert result.id == recorded["result"]["id"]
    assert transport.steps == []
    stored = json.loads(token_file.read_text(encoding="utf-8"))
    assert stored["refresh_token"] == "rft.test-token"
    assert token_file.stat().st_mode & 0o777 == 0o600
    http, transport = client_for(recorded["steps"])
    monkeypatch.setenv("TIKTOK_REFRESH_TOKEN", "stale-refresh")
    result = upload_short("tiktok", video, CAPTION, http=http)
    assert result.id == recorded["result"]["id"]
    refresh_body = transport.requests[0].content.decode("utf-8")
    assert "rft.test-token" in refresh_body
    assert "stale-refresh" not in refresh_body


def test_upload_short_module_stays_off_the_site_backend():
    assert not (REPO_ROOT / "backend" / "app" / "upload_short.py").exists()
    assert (TOOL_ROOT / "youtube.py").is_file()
    env_example = (REPO_ROOT / ".env.example").read_text(encoding="utf-8")
    for name in SECRET_NAMES:
        assert name not in env_example
