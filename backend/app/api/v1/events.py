from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query

from app.api.deps import Superuser
from app.catalog_admin.bootstrap import apply_catalog_bootstrap
from app.crud import list_events
from app.schemas import EventRead

router = APIRouter()


@router.get("/events", response_model=list[EventRead])
async def get_events(lang: Annotated[str | None, Query()] = None) -> list[EventRead]:
    return [EventRead(**item) for item in await list_events(lang=lang)]


@router.post("/events/bulk-add")
async def bulk_add_events(_: Superuser) -> dict[str, str]:
    await apply_catalog_bootstrap()
    return {"status": "ok"}
