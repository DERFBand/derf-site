from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserCreate(BaseModel):
    username: str
    email: Optional[EmailStr] = None
    password: str = Field(..., min_length=1)


class UserLogin(BaseModel):
    username: str
    password: str = Field(..., min_length=1)


class UserRead(BaseModel):
    id: int
    username: str
    email: Optional[EmailStr] = None
    display_name: Optional[str] = None
    vk_user_id: Optional[int] = None
    is_active: bool
    is_superuser: bool = False


class UserAdminUpdate(BaseModel):
    is_superuser: Optional[bool] = None
    is_active: Optional[bool] = None


class VkLoginStatus(BaseModel):
    configured: bool


class ReleaseCreate(BaseModel):
    slug: str
    external_url: Optional[str] = None
    cover_url: Optional[str] = None
    release_date: Optional[datetime] = None
    lang: str = "en"
    title: Optional[str] = None
    description: Optional[str] = None
    sort_order: int = 0


class ReleaseStreamingLinkRead(BaseModel):
    service: str
    url: str


class ReleaseRead(BaseModel):
    id: int
    slug: str
    external_url: Optional[str] = None
    playback_url: Optional[str] = None
    cover_url: Optional[str] = None
    release_date: Optional[datetime] = None
    title: Optional[str] = None
    description: Optional[str] = None
    sort_order: int = 0
    streaming_links: list[ReleaseStreamingLinkRead] = []
    unavailable_services: list[str] = []


class SongRead(BaseModel):
    id: int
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


class EventCreate(BaseModel):
    title: str
    venue: Optional[str] = None
    city: Optional[str] = None
    start_at: datetime
    ticket_url: Optional[str] = None
    source_url: Optional[str] = None
    lang: str = "en"
    description: Optional[str] = None


class EventRead(BaseModel):
    id: int
    title: str
    venue: Optional[str] = None
    city: Optional[str] = None
    start_at: datetime
    ticket_url: Optional[str] = None
    source_url: Optional[str] = None
    is_cancelled: bool = False
    description: Optional[str] = None
    image_url: Optional[str] = None


class MediaItemRead(BaseModel):
    id: int
    media_type: str
    source: str
    source_id: Optional[str] = None
    url: str
    thumbnail_url: Optional[str] = None
    title: Optional[str] = None
    alt_text: Optional[str] = None
    caption: Optional[str] = None
    album_title: Optional[str] = None
    lang: Optional[str] = None
    is_featured: bool = False
    uploaded_at: datetime


class PressItemRead(BaseModel):
    id: int
    title: Optional[str] = None
    url: str
    kind: str
    source: Optional[str] = None
    published_at: Optional[datetime] = None
    description: Optional[str] = None
    image_url: Optional[str] = None


class SiteLinkRead(BaseModel):
    id: int
    key: str
    label: str
    url: str
    sort_order: int = 0


class SiteSettingsRead(BaseModel):
    values: dict[str, str]


class ThreadCreate(BaseModel):
    title: str


class ThreadRead(BaseModel):
    id: int
    title: str
    created_by_id: Optional[int] = None
    source_url: Optional[str] = None
    created_at: datetime
    starter_author_name: Optional[str] = None
    starter_author_id: Optional[int] = None
    starter_vk_user_id: Optional[int] = None
    reply_count: int = 0
    last_activity_at: Optional[datetime] = None
    excerpt: Optional[str] = None


class PostCreate(BaseModel):
    content: str


class PostUpdate(BaseModel):
    content: str


class PostRead(BaseModel):
    id: int
    thread_id: int
    author_id: Optional[int] = None
    author_name: Optional[str] = None
    vk_user_id: Optional[int] = None
    content: str
    source_url: Optional[str] = None
    parent_id: Optional[int] = None
    parent_author_name: Optional[str] = None
    created_at: datetime
    edited_at: Optional[datetime] = None


class HomeContent(BaseModel):
    latest_release: Optional[ReleaseRead] = None
    next_event: Optional[EventRead] = None
    upcoming_events: list[EventRead] = []
    featured_media: list[MediaItemRead] = []
    press_items: list[PressItemRead] = []
    site_links: list[SiteLinkRead] = []
