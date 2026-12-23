"""Request and response models for the unified catalogue admin API."""
from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field


class TranslationFields(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    venue: Optional[str] = None
    city: Optional[str] = None


class EventAdminWrite(BaseModel):
    title: str
    venue: Optional[str] = None
    city: Optional[str] = None
    start_at: datetime
    ticket_url: Optional[str] = None
    source_url: Optional[str] = None
    is_cancelled: bool = False
    image_url: Optional[str] = None
    translations: dict[str, TranslationFields] = Field(default_factory=dict)


class EventAdminRead(EventAdminWrite):
    id: int


class SongAdminWrite(BaseModel):
    slug: str
    title: str
    language: Optional[str] = None
    author: Optional[str] = None
    year_label: Optional[str] = None
    source_url: Optional[str] = None
    lyrics: Optional[str] = None
    playback_url: Optional[str] = None
    duration: Optional[str] = None
    recording_credit: Optional[str] = None
    is_live: bool = False
    sort_order: int = 0
    image_url: Optional[str] = None


class SongAdminRead(SongAdminWrite):
    id: int


class ReleaseAdminWrite(BaseModel):
    slug: str
    external_url: Optional[str] = None
    playback_url: Optional[str] = None
    cover_url: Optional[str] = None
    release_date: Optional[datetime] = None
    sort_order: int = 0
    title: str
    descriptions: dict[str, str] = Field(default_factory=dict)
    streaming_urls: dict[str, str] = Field(default_factory=dict)


class ReleaseAdminRead(ReleaseAdminWrite):
    id: int


class PressAdminWrite(BaseModel):
    url: str
    kind: str = "article"
    source: Optional[str] = None
    published_at: Optional[datetime] = None
    image_url: Optional[str] = None
    translations: dict[str, TranslationFields] = Field(default_factory=dict)


class PressAdminRead(PressAdminWrite):
    id: int


class MediaAdminWrite(BaseModel):
    media_type: str
    source: str = "local"
    source_id: Optional[str] = None
    url: str
    thumbnail_url: Optional[str] = None
    title: Optional[str] = None
    alt_text: Optional[str] = None
    caption: Optional[str] = None
    lang: Optional[str] = None
    is_featured: bool = False
    captions: dict[str, str] = Field(default_factory=dict)
    titles: dict[str, str] = Field(default_factory=dict)


class MediaAdminRead(MediaAdminWrite):
    id: int
    uploaded_at: datetime


class SiteLinkAdminWrite(BaseModel):
    key: str
    label: str
    url: str
    sort_order: int = 0
    is_active: bool = True


class SiteLinkAdminRead(SiteLinkAdminWrite):
    id: int


class SiteSettingAdminWrite(BaseModel):
    key: str
    lang: Optional[str] = None
    value: str
    is_active: bool = True


class SiteSettingAdminRead(SiteSettingAdminWrite):
    id: int


class CatalogResourcesRead(BaseModel):
    resources: list[str]


class CatalogImportResult(BaseModel):
    status: str = "ok"
    source: str = "json"


AdminWriteModel = (
    EventAdminWrite
    | SongAdminWrite
    | ReleaseAdminWrite
    | PressAdminWrite
    | MediaAdminWrite
    | SiteLinkAdminWrite
    | SiteSettingAdminWrite
)


def parse_admin_write(resource: str, payload: dict[str, Any]) -> AdminWriteModel:
    models = {
        "events": EventAdminWrite,
        "songs": SongAdminWrite,
        "releases": ReleaseAdminWrite,
        "press": PressAdminWrite,
        "media": MediaAdminWrite,
        "site-links": SiteLinkAdminWrite,
        "site-settings": SiteSettingAdminWrite,
    }
    model = models.get(resource)
    if model is None:
        raise KeyError(resource)
    return model(**payload)


def parse_admin_patch(resource: str, payload: dict[str, Any]) -> dict[str, Any]:
    """Allow partial updates: only fields present in the payload."""
    return payload