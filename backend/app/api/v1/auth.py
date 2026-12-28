from __future__ import annotations

import re
from json import JSONDecodeError
from typing import Annotated
from urllib.parse import quote, urlparse

import httpx
from fastapi import APIRouter, HTTPException, Query, Request, status
from fastapi.responses import RedirectResponse
from pydantic import ValidationError

from app.api.deps import CurrentUser
from app.core.config import settings
from app.core.security import (
    create_access_token,
    get_password_hash,
    verify_password,
)
from app.crud import create_user, get_user_by_email, get_user_by_username
from app.db.session import AsyncSessionLocal
from app.forum_archive import claim_archive_posts, get_user_by_vk_id
from app.models import User
from app.schemas import Token, UserCreate, UserLogin, UserRead, VkLoginStatus
from app.vk_oauth import (
    create_vk_state,
    exchange_vk_code,
    fetch_vk_profile,
    vk_authorize_url,
    vk_display_name,
    vk_state_is_valid,
)

router = APIRouter()
_LOGIN_PAGE = re.compile(r"^/(?:(?:en-GB|de|ru|fr)/)?login$")
_FORM_CONTENT_TYPES = ("application/x-www-form-urlencoded", "multipart/form-data")


def _to_user_read(user: User) -> UserRead:
    return UserRead(
        id=user.id,
        username=user.username,
        email=user.email,
        display_name=user.display_name,
        vk_user_id=user.vk_user_id,
        is_active=user.is_active,
        is_superuser=user.is_superuser,
    )


def _frontend_login_url(fragment: str) -> str:
    return f"{settings.FRONTEND_URL.rstrip('/')}/login#{fragment}"


def _login_page_path(request: Request) -> str:
    path = urlparse(request.headers.get("referer") or "").path
    if _LOGIN_PAGE.fullmatch(path):
        return path
    return "/login"


async def _user_for_credentials(username: str, password: str) -> User | None:
    if not username or not password:
        return None
    user = await get_user_by_username(username)
    if not user or not user.is_active or not verify_password(password, user.hashed_password):
        return None
    return user


def _is_form_login(request: Request) -> bool:
    content_type = str(request.headers.get("content-type") or "")
    return content_type.startswith(_FORM_CONTENT_TYPES)


async def _unique_vk_username(vk_user_id: int) -> str:
    base = f"vk{vk_user_id}"
    if await get_user_by_username(base) is None:
        return base
    suffix = 2
    while await get_user_by_username(f"{base}-{suffix}") is not None:
        suffix += 1
    return f"{base}-{suffix}"


async def find_or_create_vk_user(vk_user_id: int, display_name: str) -> User:
    existing = await get_user_by_vk_id(vk_user_id)
    if existing is not None:
        if display_name and existing.display_name != display_name and not existing.is_superuser:
            async with AsyncSessionLocal() as session:
                stored = await session.get(User, existing.id)
                if stored is not None:
                    stored.display_name = display_name
                    session.add(stored)
                    await session.commit()
                    await session.refresh(stored)
                    existing = stored
        await claim_archive_posts(existing)
        return existing

    created = await create_user(
        User(
            username=await _unique_vk_username(vk_user_id),
            hashed_password=None,
            display_name=display_name,
            vk_user_id=vk_user_id,
        ),
    )
    await claim_archive_posts(created)
    return created


@router.post("/register", response_model=UserRead)
async def register(data: UserCreate) -> UserRead:
    existing = await get_user_by_username(data.username)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Username already taken",
        )
    if data.email and await get_user_by_email(data.email):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already taken")
    user = User(
        username=data.username, email=data.email, hashed_password=get_password_hash(data.password),
    )
    created = await create_user(user)
    return _to_user_read(created)


@router.post("/login", response_model=Token)
async def login(request: Request) -> Token | RedirectResponse:
    if _is_form_login(request):
        form = await request.form()
        page = _login_page_path(request)
        user = await _user_for_credentials(
            str(form.get("username") or ""),
            str(form.get("password") or ""),
        )
        if user is None:
            return RedirectResponse(f"{page}?signin=failed", status_code=status.HTTP_303_SEE_OTHER)
        token = create_access_token(str(user.id))
        return RedirectResponse(
            f"{page}#access_token={quote(token, safe='')}",
            status_code=status.HTTP_303_SEE_OTHER,
        )
    try:
        data = UserLogin(**(await request.json()))
    except (ValidationError, JSONDecodeError, TypeError, ValueError) as err:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid login payload",
        ) from err
    user = await _user_for_credentials(data.username, data.password)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    return Token(access_token=create_access_token(str(user.id)))


@router.get("/me", response_model=UserRead)
async def me(current_user: CurrentUser) -> UserRead:
    return _to_user_read(current_user)


@router.get("/vk/status", response_model=VkLoginStatus)
async def vk_login_status() -> VkLoginStatus:
    return VkLoginStatus(configured=settings.vk_login_configured)


@router.get("/vk/start")
async def vk_login_start() -> RedirectResponse:
    if not settings.vk_login_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="VK login is not configured",
        )
    return RedirectResponse(vk_authorize_url(create_vk_state()), status_code=status.HTTP_302_FOUND)


@router.get("/vk/callback")
async def vk_login_callback(
    code: Annotated[str | None, Query()] = None,
    state: Annotated[str | None, Query()] = None,
    error: Annotated[str | None, Query()] = None,
) -> RedirectResponse:
    if not settings.vk_login_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="VK login is not configured",
        )
    if error or not code or not vk_state_is_valid(state):
        return RedirectResponse(
            _frontend_login_url("vk_error=1"), status_code=status.HTTP_302_FOUND,
        )
    try:
        token_payload = await exchange_vk_code(code)
        access = str(token_payload["access_token"])
        vk_user_id = int(token_payload["user_id"])
        profile = await fetch_vk_profile(access, vk_user_id)
        user = await find_or_create_vk_user(vk_user_id, vk_display_name(profile))
    except (HTTPException, httpx.HTTPError, OSError, ValueError, KeyError, TypeError):
        return RedirectResponse(
            _frontend_login_url("vk_error=1"), status_code=status.HTTP_302_FOUND,
        )
    if not user.is_active:
        return RedirectResponse(
            _frontend_login_url("vk_error=1"), status_code=status.HTTP_302_FOUND,
        )
    access_token = create_access_token(str(user.id))
    return RedirectResponse(
        _frontend_login_url(f"vk_token={quote(access_token, safe='')}"),
        status_code=status.HTTP_302_FOUND,
    )
