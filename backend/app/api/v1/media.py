from __future__ import annotations

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from app.core.security import get_current_superuser
from app.crud import list_media, save_media_item, update_media_item
from app.models import MediaItem, User
from app.schemas import MediaItemRead
from app.services.media_storage import UploadRejected, save_upload_file

router = APIRouter()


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

    item = MediaItem(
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
    saved = await save_media_item(item)
    return MediaItemRead(
        id=saved.id,
        media_type=saved.media_type,
        source=saved.source,
        source_id=saved.source_id,
        url=saved.url,
        thumbnail_url=saved.thumbnail_url,
        title=saved.title,
        alt_text=saved.alt_text,
        caption=saved.caption,
        album_title=saved.title,
        lang=saved.lang,
        is_featured=saved.is_featured,
        uploaded_at=saved.uploaded_at,
    )


@router.patch('/media/{item_id}', response_model=MediaItemRead)
async def patch_media(
    item_id: int,
    payload: dict,
    _: User = Depends(get_current_superuser),
):
    saved = await update_media_item(
        item_id,
        title=payload.get('title'),
        caption=payload.get('caption'),
        is_featured=payload.get('is_featured'),
    )
    if saved is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Media item not found')
    return MediaItemRead(
        id=saved.id,
        media_type=saved.media_type,
        source=saved.source,
        source_id=saved.source_id,
        url=saved.url,
        thumbnail_url=saved.thumbnail_url,
        title=saved.title,
        alt_text=saved.alt_text,
        caption=saved.caption,
        album_title=saved.title,
        lang=saved.lang,
        is_featured=saved.is_featured,
        uploaded_at=saved.uploaded_at,
    )


@router.get('/media/list', response_model=list[MediaItemRead])
async def api_list_media(media_type: str | None = None, featured_only: bool = False, lang: str | None = None):
    return [MediaItemRead(**item) for item in await list_media(media_type=media_type, featured_only=featured_only, lang=lang)]
