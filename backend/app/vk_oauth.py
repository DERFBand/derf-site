"""VK OAuth URL helpers and token exchange."""

from __future__ import annotations

from datetime import timedelta
from typing import Any, cast
from urllib.parse import urlencode

import httpx
from jose import JWTError, jwt

from app.core.config import settings
from app.core.security import create_access_token

VK_AUTHORIZE_URL = "https://oauth.vk.com/authorize"
VK_OAUTH_ACCESS_URL = "https://oauth.vk.com/access_token"
VK_API_URL = "https://api.vk.com/method/users.get"
VK_API_VERSION = "5.199"
VK_STATE_SUBJECT = "vk-oauth"


def create_vk_state() -> str:
    """Create vk state."""

    return create_access_token(VK_STATE_SUBJECT, expires_delta=timedelta(minutes=15))


def vk_state_is_valid(state: str | None) -> bool:
    """Vk state is valid."""

    if not state:
        return False
    try:
        payload = jwt.decode(state, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except JWTError:
        return False
    return bool(payload.get("sub") == VK_STATE_SUBJECT)


def vk_authorize_url(state: str) -> str:
    """Vk authorize url."""

    query = urlencode(
        {
            "client_id": settings.VK_APP_ID,
            "display": "page",
            "redirect_uri": settings.VK_REDIRECT_URI,
            "scope": "",
            "response_type": "code",
            "v": VK_API_VERSION,
            "state": state,
        },
    )
    return f"{VK_AUTHORIZE_URL}?{query}"


async def exchange_vk_code(code: str) -> dict[str, Any]:
    """Exchange vk code."""

    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.get(
            VK_OAUTH_ACCESS_URL,
            params={
                "client_id": settings.VK_APP_ID,
                "client_secret": settings.VK_APP_SECRET,
                "redirect_uri": settings.VK_REDIRECT_URI,
                "code": code,
            },
        )
        response.raise_for_status()
        payload = response.json()
    if payload.get("error") or not payload.get("access_token") or not payload.get("user_id"):
        msg = "VK token exchange failed"
        raise ValueError(msg)
    return cast("dict[str, Any]", payload)


async def fetch_vk_profile(access_token: str, user_id: int) -> dict[str, Any]:
    """Fetch vk profile."""

    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.get(
            VK_API_URL,
            params={
                "access_token": access_token,
                "user_ids": user_id,
                "v": VK_API_VERSION,
            },
        )
        response.raise_for_status()
        payload = response.json()
    users = payload.get("response") or []
    if not users:
        msg = "VK profile is missing"
        raise ValueError(msg)
    return cast("dict[str, Any]", users[0])


def vk_display_name(profile: dict[str, Any]) -> str:
    """Vk display name."""

    parts = [
        str(profile.get("first_name") or "").strip(),
        str(profile.get("last_name") or "").strip(),
    ]
    name = " ".join(part for part in parts if part)
    return name or f"VK {profile.get('id')}"
