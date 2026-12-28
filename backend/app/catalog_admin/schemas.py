"""Request and response models for the unified catalogue admin API."""

from __future__ import annotations

from datetime import datetime
from typing import Any, cast

from pydantic import BaseModel, Field


class TranslationFields(BaseModel):
    """Translation Fields."""

    title: str | None = None
    description: str | None = None
    venue: str | None = None
    city: str | None = None


class EventAdminWrite(BaseModel):
    """Event Admin Write."""

    title: str
    venue: str | None = None
    city: str | None = None
    start_at: datetime
    ticket_url: str | None = None
    source_url: str | None = None
    is_cancelled: bool = False
    image_url: str | None = None
    translations: dict[str, TranslationFields] = Field(default_factory=dict)


class EventAdminRead(EventAdminWrite):
    """Event Admin Read."""

    id: int


class SongAdminWrite(BaseModel):
    """Song Admin Write."""

    slug: str
    title: str
    language: str | None = None
    author: str | None = None
    year_label: str | None = None
    source_url: str | None = None
    lyrics: str | None = None
    playback_url: str | None = None
    duration: str | None = None
    recording_credit: str | None = None
    is_live: bool = False
    sort_order: int = 0
    image_url: str | None = None


class SongAdminRead(SongAdminWrite):
    """Song Admin Read."""

    id: int


class ReleaseAdminWrite(BaseModel):
    """Release Admin Write."""

    slug: str
    external_url: str | None = None
    playback_url: str | None = None
    cover_url: str | None = None
    release_date: datetime | None = None
    sort_order: int = 0
    title: str
    descriptions: dict[str, str] = Field(default_factory=dict)
    streaming_urls: dict[str, str] = Field(default_factory=dict)


class ReleaseAdminRead(ReleaseAdminWrite):
    """Release Admin Read."""

    id: int


class PressAdminWrite(BaseModel):
    """Press Admin Write."""

    url: str
    kind: str = "article"
    source: str | None = None
    published_at: datetime | None = None
    image_url: str | None = None
    translations: dict[str, TranslationFields] = Field(default_factory=dict)


class PressAdminRead(PressAdminWrite):
    """Press Admin Read."""

    id: int


class MediaAdminWrite(BaseModel):
    """Media Admin Write."""

    media_type: str
    source: str = "local"
    source_id: str | None = None
    url: str
    thumbnail_url: str | None = None
    title: str | None = None
    alt_text: str | None = None
    caption: str | None = None
    lang: str | None = None
    is_featured: bool = False
    captions: dict[str, str] = Field(default_factory=dict)
    titles: dict[str, str] = Field(default_factory=dict)


class MediaAdminRead(MediaAdminWrite):
    """Media Admin Read."""

    id: int
    uploaded_at: datetime


class SiteLinkAdminWrite(BaseModel):
    """Site Link Admin Write."""

    key: str
    label: str
    url: str
    sort_order: int = 0
    is_active: bool = True


class SiteLinkAdminRead(SiteLinkAdminWrite):
    """Site Link Admin Read."""

    id: int


class SiteSettingAdminWrite(BaseModel):
    """Site Setting Admin Write."""

    key: str
    lang: str | None = None
    value: str
    is_active: bool = True


class SiteSettingAdminRead(SiteSettingAdminWrite):
    """Site Setting Admin Read."""

    id: int


class CatalogResourcesRead(BaseModel):
    """Catalog Resources Read."""

    resources: list[str]


class CatalogImportResult(BaseModel):
    """Catalog Import Result."""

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
    """Parse admin write."""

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
    return cast("AdminWriteModel", model(**payload))


def parse_admin_patch(_resource: str, payload: dict[str, Any]) -> dict[str, Any]:
    """Allow partial updates: only fields present in the payload."""
    return payload
