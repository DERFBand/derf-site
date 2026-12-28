"""Dispatch one clip upload to the named platform client."""

from __future__ import annotations

from pathlib import Path

import httpx

from upload_short.caption import Caption
from upload_short.credentials import (
    INSTAGRAM_SECRETS,
    VK_SECRETS,
    YOUTUBE_SECRETS,
    require_secrets,
    tiktok_refresh_token,
    vk_group_id,
)
from upload_short.errors import UploadError
from upload_short.files import (
    require_instagram_reels_mp4,
    require_video_file,
    require_youtube_short_mp4,
)
from upload_short.http import build_client
from upload_short.instagram import InstagramReelsClient
from upload_short.result import UploadResult
from upload_short.tiktok import TikTokClient
from upload_short.vk import VkClipsClient
from upload_short.wave_guards import (
    require_at_most_one_tiktok_anchor_per_day,
    require_single_platform_upload,
)
from upload_short.youtube import YoutubeShortsClient

PLATFORMS = ("youtube", "vk", "instagram", "tiktok")
PLATFORM_NAMES = frozenset(PLATFORMS)


def upload_short(
    platform: str,
    file_path: str | Path,
    caption: Caption,
    cover: str | Path | None = None,
    *,
    clip_uid: str | None = None,
    dry_run: bool = False,
    http: httpx.Client | None = None,
) -> UploadResult:
    """Upload one clip, or validate the inputs when ``dry_run`` is true.

    Args:
        platform: One of ``youtube``, ``vk``, ``instagram``, or ``tiktok``.
        file_path: Local MP4.
        caption: Title, description, and full-video link.
        cover: Optional cover file or public cover URL.
        clip_uid: Optional anchor id for ledger wave guards on live upload.
        dry_run: When true, skip credentials, probes, and network calls.
        http: Optional HTTP client used by tests.

    Returns:
        The published URL and id, or empty values for a dry run.

    Raises:
        UploadError: The platform, file, caption, secrets, or platform call is unusable.
    """
    if platform not in PLATFORM_NAMES:
        raise UploadError(f"unknown platform: {platform}")
    require_video_file(file_path)
    if dry_run:
        return UploadResult(url="", id="")
    video = _validated_video_path(platform, Path(file_path))
    owns_http = http is None
    client = http or build_client()
    try:
        return _live_upload(platform, video, caption, cover, client, clip_uid=clip_uid)
    finally:
        if owns_http:
            client.close()


def _validated_video_path(platform: str, video: Path) -> Path:
    if platform == "youtube":
        return require_youtube_short_mp4(video)
    if platform == "instagram":
        return require_instagram_reels_mp4(video)
    return require_video_file(video)


def _live_upload(
    platform: str,
    file_path: Path,
    caption: Caption,
    cover: str | Path | None,
    http: httpx.Client,
    *,
    clip_uid: str | None = None,
) -> UploadResult:
    uid = (clip_uid or "").strip()
    if platform == "tiktok":
        require_at_most_one_tiktok_anchor_per_day(exclude_clip_uid=uid or None)
    if uid:
        require_single_platform_upload(clip_uid=uid, platform=platform)
    if platform == "youtube":
        secrets = require_secrets(YOUTUBE_SECRETS)
        return YoutubeShortsClient(
            http=http,
            client_id=secrets["YOUTUBE_CLIENT_ID"],
            client_secret=secrets["YOUTUBE_CLIENT_SECRET"],
            refresh_token=secrets["YOUTUBE_REFRESH_TOKEN"],
        ).upload(file_path, caption, cover)
    if platform == "vk":
        secrets = require_secrets(VK_SECRETS)
        return VkClipsClient(
            http=http,
            access_token=secrets["VK_UPLOAD_TOKEN"],
            group_id=vk_group_id(),
        ).upload(file_path, caption, cover)
    if platform == "instagram":
        secrets = require_secrets(INSTAGRAM_SECRETS)
        return InstagramReelsClient(
            http=http,
            access_token=secrets["INSTAGRAM_ACCESS_TOKEN"],
            user_id=secrets["INSTAGRAM_USER_ID"],
        ).upload(file_path, caption, cover)
    secrets = require_secrets(("TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"))
    return TikTokClient(
        http=http,
        client_key=secrets["TIKTOK_CLIENT_KEY"],
        client_secret=secrets["TIKTOK_CLIENT_SECRET"],
        refresh_token=tiktok_refresh_token(),
    ).upload(file_path, caption, cover)