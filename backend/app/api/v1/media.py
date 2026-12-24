from __future__ import annotations

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from app.catalog_admin.schemas import MediaAdminWrite
from app.catalog_admin.service import admin_update, upsert_media
from app.core.security import get_current_superuser
from app.crud import list_events, list_media
from app.home_featured_media import select_home_featured_media
from app.models import User
from app.schemas import MediaItemRead
from app.services.media_storage import UploadRejected, save_upload_file

router = APIRouter()


def _media_read(saved: dict) -> MediaItemRead:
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


@router.post('/media/upload', response_model=MediaItemRead)
async def upload_media(
    file: UploadFile = File(...),
    media_type: str = Form(default='photo'),
    source: str = Form(default='local'),
    title: str | None = Form(default=None),
    alt_text: str | None = Form(default=None),
    caption: str | None = Form(default=None),
    lang: str | None = Form(default=None),
    is_featured: bool = Form(default=False),
    _: User = Depends(get_current_superuser),
):
    try:
        stored = await save_upload_file(file)
    except UploadRejected as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    saved = await upsert_media(
        MediaAdminWrite(
            media_type=media_type,
            source=source,
            url=stored['url'],
            thumbnail_url=stored['thumbnail'],
            title=title,
            alt_text=alt_text,
            caption=caption,
            lang=lang,
            is_featured=is_featured,
        )
    )
    return _media_read(saved)


@router.patch('/media/{item_id}', response_model=MediaItemRead)
async def patch_media(
    item_id: int,
    payload: dict,
    _: User = Depends(get_current_superuser),
):
    patch = {key: value for key, value in payload.items() if value is not None}
    saved = await admin_update("media", item_id, patch)
    if saved is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Media item not found')
    return _media_read(saved)


@router.get('/media/list', response_model=list[MediaItemRead])
async def api_list_media(media_type: str | None = None, featured_only: bool = False, lang: str | None = None):
    if featured_only:
        events = await list_events(lang=lang)
        media_items = await list_media(lang=lang)
        rows = select_home_featured_media(events, media_items)
        if media_type:
            rows = [item for item in rows if item.get("media_type") == media_type]
        return [MediaItemRead(**item) for item in rows]
    return [MediaItemRead(**item) for item in await list_media(media_type=media_type, featured_only=False, lang=lang)]