from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from app.api.deps import Superuser
from app.catalog_admin.schemas import MediaAdminWrite
from app.catalog_admin.service import admin_update, upsert_media
from app.crud import list_events, list_media
from app.home_featured_media import select_home_featured_media
from app.schemas import MediaItemRead
from app.services.media_storage import UploadRejectedError, save_upload_file

router = APIRouter()

UploadBody = Annotated[UploadFile, File(...)]


def _media_read(saved: dict[str, Any]) -> MediaItemRead:
    return MediaItemRead(
        id=saved["id"],
        media_type=saved["media_type"],
        source=saved["source"],
        source_id=saved.get("source_id"),
        url=saved["url"],
        thumbnail_url=saved.get("thumbnail_url"),
        title=saved.get("title"),
        alt_text=saved.get("alt_text"),
        caption=saved.get("caption"),
        album_title=saved.get("title"),
        lang=saved.get("lang"),
        is_featured=saved.get("is_featured", False),
        uploaded_at=saved["uploaded_at"],
    )


@router.post("/media/upload", response_model=MediaItemRead)
async def upload_media(
    _: Superuser,
    file: UploadBody,
    media_type: Annotated[str, Form()] = "photo",
    source: Annotated[str, Form()] = "local",
    title: Annotated[str | None, Form()] = None,
    alt_text: Annotated[str | None, Form()] = None,
    caption: Annotated[str | None, Form()] = None,
    lang: Annotated[str | None, Form()] = None,
    is_featured: Annotated[bool, Form()] = False,
) -> MediaItemRead:
    try:
        stored = await save_upload_file(file)
    except UploadRejectedError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    saved = await upsert_media(
        MediaAdminWrite(
            media_type=media_type,
            source=source,
            url=stored["url"],
            thumbnail_url=stored["thumbnail"],
            title=title,
            alt_text=alt_text,
            caption=caption,
            lang=lang,
            is_featured=is_featured,
        ),
    )
    return _media_read(saved)


@router.patch("/media/{item_id}", response_model=MediaItemRead)
async def patch_media(
    item_id: int,
    payload: dict[str, Any],
    _: Superuser,
) -> MediaItemRead:
    patch = {key: value for key, value in payload.items() if value is not None}
    saved = await admin_update("media", item_id, patch)
    if saved is None:
        detail = "Media item not found"
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)
    return _media_read(saved)


@router.get("/media/list", response_model=list[MediaItemRead])
async def api_list_media(
    media_type: str | None = None,
    featured_only: bool = False,
    lang: str | None = None,
) -> list[MediaItemRead]:
    if featured_only:
        events = await list_events(lang=lang)
        media_items = await list_media(lang=lang)
        rows = select_home_featured_media(events, media_items)
        if media_type:
            rows = [item for item in rows if item.get("media_type") == media_type]
        return [MediaItemRead(**item) for item in rows]
    items = await list_media(media_type=media_type, featured_only=False, lang=lang)
    return [MediaItemRead(**item) for item in items]
