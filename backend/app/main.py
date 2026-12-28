"""FastAPI application entrypoint and router wiring."""

from __future__ import annotations

import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.v1 import (
    analytics,
    auth,
    catalog_admin,
    chat,
    content,
    events,
    forum,
    media,
    users_admin,
)
from app.catalog_admin.seed import seed_default_content
from app.core.config import settings
from app.crud import ensure_user, promote_superuser
from app.db.session import init_db
from app.forum_archive import link_admin_vk_account, seed_forum_archive

Path(settings.MEDIA_ROOT).mkdir(parents=True, exist_ok=True)
Path(settings.STATIC_ROOT).mkdir(parents=True, exist_ok=True)

app = FastAPI(title=settings.PROJECT_NAME)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/media", StaticFiles(directory=settings.MEDIA_ROOT), name="media")
app.mount("/static", StaticFiles(directory=settings.STATIC_ROOT), name="static")


@app.on_event("startup")
async def startup_event() -> None:
    """Initialize database, catalogue seed, and optional admin user."""

    if settings.uses_default_secret_key:
        msg = "SECRET_KEY must be set to a non-default value"
        raise RuntimeError(msg)
    await init_db()
    await seed_default_content()
    admin_username = os.getenv("ADMIN_USERNAME")
    admin_password = os.getenv("ADMIN_PASSWORD")
    if admin_username and admin_password:
        admin = await ensure_user(
            admin_username, os.getenv("ADMIN_EMAIL"), admin_password, is_superuser=True,
        )
        if not admin.is_superuser and admin.id is not None:
            await promote_superuser(admin.id)
        await link_admin_vk_account(admin.username)
    await seed_forum_archive()


app.include_router(analytics.router, prefix="/api/v1/analytics", tags=["analytics"])
app.include_router(auth.router, prefix="/api/v1/auth", tags=["auth"])
app.include_router(catalog_admin.router, prefix="/api/v1/admin", tags=["catalog-admin"])
app.include_router(users_admin.router, prefix="/api/v1/admin", tags=["users-admin"])
app.include_router(content.router, prefix="/api/v1/content", tags=["content"])
app.include_router(events.router, prefix="/api/v1", tags=["events"])
app.include_router(media.router, prefix="/api/v1", tags=["media"])
app.include_router(forum.router, prefix="/api/v1/forum", tags=["forum"])
app.include_router(chat.router, prefix="/api/v1", tags=["chat"])


@app.get("/health")
async def health() -> dict[str, str]:
    """Report API health."""

    return {"status": "ok"}
