"""Pydantic request and response models for the HTTP API."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field


def _oauth_bearer_kind() -> Literal["bearer"]:
    """Oauth bearer kind."""

    return "bearer"


class Token(BaseModel):
    """Token."""

    access_token: str
    token_type: Literal["bearer"] = Field(default_factory=_oauth_bearer_kind)


class UserCreate(BaseModel):
    """User Create."""

    username: str
    email: EmailStr | None = None
    password: str = Field(..., min_length=1)


class UserLogin(BaseModel):
    """User Login."""

    username: str
    password: str = Field(..., min_length=1)


class UserRead(BaseModel):
    """User Read."""

    id: int
    username: str
    email: EmailStr | None = None
    display_name: str | None = None
    vk_user_id: int | None = None
    is_active: bool
    is_superuser: bool = False


class UserAdminUpdate(BaseModel):
    """User Admin Update."""

    is_superuser: bool | None = None
    is_active: bool | None = None


class VkLoginStatus(BaseModel):
    """Vk Login Status."""

    configured: bool


class ReleaseCreate(BaseModel):
    """Release Create."""

    slug: str
    external_url: str | None = None
    cover_url: str | None = None
    release_date: datetime | None = None
    lang: str = "en"
    title: str | None = None
    description: str | None = None
    sort_order: int = 0


class ReleaseStreamingLinkRead(BaseModel):
    """Release Streaming Link Read."""

    service: str
    url: str


class ReleaseRead(BaseModel):
    """Release Read."""

    id: int
    slug: str
    external_url: str | None = None
    playback_url: str | None = None
    cover_url: str | None = None
    release_date: datetime | None = None
    title: str | None = None
    description: str | None = None
    sort_order: int = 0
    streaming_links: list[ReleaseStreamingLinkRead] = []
    unavailable_services: list[str] = []


class SongRead(BaseModel):
    """Song Read."""

    id: int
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


class EventCreate(BaseModel):
    """Event Create."""

    title: str
    venue: str | None = None
    city: str | None = None
    start_at: datetime
    ticket_url: str | None = None
    source_url: str | None = None
    lang: str = "en"
    description: str | None = None


class EventRead(BaseModel):
    """Event Read."""

    id: int
    title: str
    venue: str | None = None
    city: str | None = None
    start_at: datetime
    ticket_url: str | None = None
    source_url: str | None = None
    is_cancelled: bool = False
    description: str | None = None
    image_url: str | None = None


class MediaItemRead(BaseModel):
    """Media Item Read."""

    id: int
    media_type: str
    source: str
    source_id: str | None = None
    url: str
    thumbnail_url: str | None = None
    title: str | None = None
    alt_text: str | None = None
    caption: str | None = None
    album_title: str | None = None
    lang: str | None = None
    is_featured: bool = False
    uploaded_at: datetime


class PressItemRead(BaseModel):
    """Press Item Read."""

    id: int
    title: str | None = None
    url: str
    kind: str
    source: str | None = None
    published_at: datetime | None = None
    description: str | None = None
    image_url: str | None = None


class SiteLinkRead(BaseModel):
    """Site Link Read."""

    id: int
    key: str
    label: str
    url: str
    sort_order: int = 0


class SiteSettingsRead(BaseModel):
    """Site Settings Read."""

    values: dict[str, str]


class ThreadCreate(BaseModel):
    """Thread Create."""

    title: str


class ThreadRead(BaseModel):
    """Thread Read."""

    id: int
    title: str
    created_by_id: int | None = None
    source_url: str | None = None
    created_at: datetime
    starter_author_name: str | None = None
    starter_author_id: int | None = None
    starter_vk_user_id: int | None = None
    reply_count: int = 0
    last_activity_at: datetime | None = None
    excerpt: str | None = None


class PostCreate(BaseModel):
    """Post Create."""

    content: str


class PostUpdate(BaseModel):
    """Post Update."""

    content: str


class PostRead(BaseModel):
    """Post Read."""

    id: int
    thread_id: int
    author_id: int | None = None
    author_name: str | None = None
    vk_user_id: int | None = None
    content: str
    source_url: str | None = None
    parent_id: int | None = None
    parent_author_name: str | None = None
    created_at: datetime
    edited_at: datetime | None = None


class HomeContent(BaseModel):
    """Home Content."""

    latest_release: ReleaseRead | None = None
    next_event: EventRead | None = None
    upcoming_events: list[EventRead] = []
    featured_media: list[MediaItemRead] = []
    press_items: list[PressItemRead] = []
    site_links: list[SiteLinkRead] = []
