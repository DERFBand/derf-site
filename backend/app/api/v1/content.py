from __future__ import annotations

from typing import Annotated, Any, TypeVar

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from app.api.deps import Superuser
from app.catalog_admin.schemas import ReleaseAdminWrite
from app.catalog_admin.service import admin_create
from app.crud import (
    get_site_settings,
    get_song_by_slug,
    list_events,
    list_media,
    list_press_items,
    list_releases,
    list_site_links,
    list_songs,
)
from app.home_featured_media import select_home_featured_media
from app.press_home import select_home_press_items
from app.release_recency import pick_latest_new_release
from app.schemas import (
    EventRead,
    HomeContent,
    MediaItemRead,
    PressItemRead,
    ReleaseCreate,
    ReleaseRead,
    SiteLinkRead,
    SiteSettingsRead,
    SongRead,
)
from app.show_time import is_upcoming_show

router = APIRouter()

ModelT = TypeVar("ModelT", bound=BaseModel)


def _as_model_list(items: list[dict[str, Any]], model: type[ModelT]) -> list[ModelT]:
    return [model(**item) for item in items]


@router.get("/releases", response_model=list[ReleaseRead])
async def api_get_releases(lang: Annotated[str | None, Query()] = None) -> list[ReleaseRead]:
    return _as_model_list(await list_releases(lang=lang), ReleaseRead)


@router.get("/songs", response_model=list[SongRead])
async def api_get_songs(lang: Annotated[str | None, Query()] = None) -> list[SongRead]:
    return _as_model_list(await list_songs(lang=lang), SongRead)


@router.get("/songs/{slug}", response_model=SongRead)
async def api_get_song(slug: str, lang: Annotated[str | None, Query()] = None) -> SongRead:
    item = await get_song_by_slug(slug, lang=lang)
    if item is None:
        raise HTTPException(status_code=404, detail="Song not found")
    return SongRead(**item)


@router.post("/releases", response_model=ReleaseRead)
async def post_release(data: ReleaseCreate, _: Superuser) -> ReleaseRead:
    created = await admin_create(
        "releases",
        ReleaseAdminWrite(
            slug=data.slug,
            release_date=data.release_date,
            title=data.title or data.slug,
            descriptions={data.lang: data.description or ""},
            external_url=data.external_url,
            cover_url=data.cover_url,
            sort_order=data.sort_order,
        ).dict(),
    )
    items = await list_releases(lang=data.lang)
    for item in items:
        if item["id"] == created["id"]:
            return ReleaseRead(**item)
    return ReleaseRead(**created)


@router.get("/press", response_model=list[PressItemRead])
async def api_get_press(lang: Annotated[str | None, Query()] = None) -> list[PressItemRead]:
    return _as_model_list(await list_press_items(lang=lang), PressItemRead)


@router.get("/links", response_model=list[SiteLinkRead])
async def api_get_links(lang: Annotated[str | None, Query()] = None) -> list[SiteLinkRead]:
    return _as_model_list(await list_site_links(lang=lang), SiteLinkRead)


@router.get("/settings", response_model=SiteSettingsRead)
async def api_get_settings(lang: Annotated[str | None, Query()] = None) -> SiteSettingsRead:
    return SiteSettingsRead(values=await get_site_settings(lang=lang))


@router.get("/home", response_model=HomeContent)
async def home_content(lang: Annotated[str | None, Query()] = None) -> HomeContent:
    releases = await list_releases(lang=lang)
    events = await list_events(lang=lang)
    all_media = await list_media(lang=lang)
    media = select_home_featured_media(events, all_media)
    press = await list_press_items(lang=lang)
    site_links = await list_site_links(lang=lang)
    picked = pick_latest_new_release(releases)
    latest_release = ReleaseRead(**picked) if picked else None
    upcoming_events = [
        EventRead(**event)
        for event in events
        if is_upcoming_show(event.get("start_at")) and not event.get("is_cancelled")
    ]
    next_event = upcoming_events[0] if upcoming_events else None
    return HomeContent(
        latest_release=latest_release,
        next_event=next_event,
        upcoming_events=upcoming_events[:5],
        featured_media=_as_model_list(media[:6], MediaItemRead),
        press_items=_as_model_list(select_home_press_items(press), PressItemRead),
        site_links=_as_model_list(site_links, SiteLinkRead),
    )
