from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Query

from app.core.security import get_current_superuser
from app.catalog_admin.bootstrap import apply_catalog_bootstrap
from app.crud import list_events
from app.models import User
from app.schemas import EventRead

router = APIRouter()


@router.get('/events', response_model=list[EventRead])
async def get_events(lang: Optional[str] = Query(default=None)):
    return [EventRead(**item) for item in await list_events(lang=lang)]


@router.post('/events/bulk-add')
async def bulk_add_events(_: User = Depends(get_current_superuser)):
    await apply_catalog_bootstrap()
    return {"status": "ok"}
