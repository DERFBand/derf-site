from datetime import datetime
from typing import List, Optional

from sqlalchemy import UniqueConstraint
from sqlmodel import Field, Relationship, SQLModel


class Release(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    slug: str = Field(index=True, unique=True)
    external_url: Optional[str] = Field(default=None, index=True)
    playback_url: Optional[str] = None
    cover_url: Optional[str] = None
    release_date: Optional[datetime] = Field(default=None, index=True)
    sort_order: int = Field(default=0, index=True)
    translations: list["ReleaseTranslation"] = Relationship(
        back_populates="release"
    )
    streaming_links: list["ReleaseStreamingLink"] = Relationship(
        back_populates="release"
    )


class ReleaseTranslation(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    release_id: int = Field(foreign_key="release.id", index=True)
    lang: str = Field(index=True)
    title: Optional[str] = None
    description: Optional[str] = None
    release: Optional[Release] = Relationship(back_populates="translations")


class ReleaseStreamingLink(SQLModel, table=True):
    """One published streaming service URL for a studio single."""

    __table_args__ = (UniqueConstraint("release_id", "service"),)

    id: Optional[int] = Field(default=None, primary_key=True)
    release_id: int = Field(foreign_key="release.id", index=True)
    service: str = Field(index=True)
    url: str
    sort_order: int = Field(default=0, index=True)
    release: Optional[Release] = Relationship(back_populates="streaming_links")


class Song(SQLModel, table=True):
    """One published song in the public catalogue.

    Titles stay as the band published them. Studio songs keep the published
    lyric text in `lyrics`. `source_url` remains a credit for the VK article
    or, for a live song, the VK Video archive.
    """

    id: Optional[int] = Field(default=None, primary_key=True)
    slug: str = Field(index=True, unique=True)
    title: str = Field(index=True)
    language: Optional[str] = None
    author: Optional[str] = None
    year_label: Optional[str] = None
    source_url: Optional[str] = None
    lyrics: Optional[str] = None
    playback_url: Optional[str] = None
    duration: Optional[str] = None
    recording_credit: Optional[str] = None
    is_live: bool = Field(default=False, index=True)
    sort_order: int = Field(default=0, index=True)
    image_url: Optional[str] = None


class Event(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    title: str = Field(index=True)
    venue: Optional[str] = Field(default=None, index=True)
    city: Optional[str] = Field(default=None, index=True)
    start_at: datetime = Field(index=True)
    ticket_url: Optional[str] = None
    source_url: Optional[str] = None
    is_cancelled: bool = Field(default=False, index=True)
    image_url: Optional[str] = None
    translations: List["EventTranslation"] = Relationship(back_populates="event")


class EventTranslation(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    event_id: int = Field(foreign_key="event.id", index=True)
    lang: str = Field(index=True)
    title: Optional[str] = None
    description: Optional[str] = None
    city: Optional[str] = None
    venue: Optional[str] = None
    event: Optional[Event] = Relationship(back_populates="translations")


class MediaItem(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    media_type: str = Field(index=True)  # photo | video | audio
    source: str = Field(default="local", index=True)  # local | vk | youtube | bandlink
    source_id: Optional[str] = Field(default=None, index=True)
    url: str
    thumbnail_url: Optional[str] = None
    title: Optional[str] = None
    alt_text: Optional[str] = None
    caption: Optional[str] = None
    album_key: Optional[str] = Field(default=None, index=True)
    lang: Optional[str] = Field(default=None, index=True)
    is_featured: bool = Field(default=False, index=True)
    uploaded_at: datetime = Field(default_factory=datetime.utcnow, index=True)
    translations: List["MediaItemTranslation"] = Relationship(back_populates="media_item")


class MediaItemTranslation(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    media_item_id: int = Field(foreign_key="mediaitem.id", index=True)
    lang: str = Field(index=True)
    title: Optional[str] = None
    alt_text: Optional[str] = None
    caption: Optional[str] = None
    media_item: Optional[MediaItem] = Relationship(back_populates="translations")


class PressItem(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    title: Optional[str] = Field(default=None, index=True)
    url: str = Field(index=True)
    kind: str = Field(default="article", index=True)
    source: Optional[str] = Field(default=None, index=True)
    published_at: Optional[datetime] = Field(default=None, index=True)
    description: Optional[str] = None
    image_url: Optional[str] = None
    translations: List["PressItemTranslation"] = Relationship(back_populates="press_item")


class PressItemTranslation(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    press_item_id: int = Field(foreign_key="pressitem.id", index=True)
    lang: str = Field(index=True)
    title: Optional[str] = None
    description: Optional[str] = None
    press_item: Optional[PressItem] = Relationship(back_populates="translations")


class SiteLink(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    key: str = Field(index=True, unique=True)
    label: str = Field(index=True)
    url: str
    sort_order: int = Field(default=0, index=True)
    is_active: bool = Field(default=True, index=True)


class SiteSetting(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    key: str = Field(index=True)
    lang: Optional[str] = Field(default=None, index=True)
    value: str
    is_active: bool = Field(default=True, index=True)


class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    username: str = Field(index=True, unique=True)
    email: Optional[str] = Field(default=None, index=True, unique=True)
    hashed_password: Optional[str] = None
    display_name: Optional[str] = None
    vk_user_id: Optional[int] = Field(default=None, index=True, unique=True)
    is_active: bool = True
    is_superuser: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow, index=True)


class Thread(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    title: str = Field(index=True)
    created_by_id: Optional[int] = Field(default=None, foreign_key="user.id", index=True)
    source_url: Optional[str] = None
    vk_post_id: Optional[int] = Field(default=None, index=True, unique=True)
    created_at: datetime = Field(default_factory=datetime.utcnow, index=True)


class Post(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    thread_id: int = Field(foreign_key="thread.id", index=True)
    author_id: Optional[int] = Field(default=None, foreign_key="user.id", index=True)
    author_name: Optional[str] = None
    vk_user_id: Optional[int] = Field(default=None, index=True)
    vk_comment_id: Optional[int] = Field(default=None, index=True, unique=True)
    source_url: Optional[str] = None
    parent_id: Optional[int] = Field(default=None, foreign_key="post.id", index=True)
    content: str
    created_at: datetime = Field(default_factory=datetime.utcnow, index=True)
    edited_at: Optional[datetime] = None


class ChatMessage(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    room: str = Field(index=True)
    sender_id: Optional[int] = Field(default=None, index=True)
    content: str
    sent_at: datetime = Field(default_factory=datetime.utcnow, index=True)


class PageView(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    path: str = Field(index=True)
    lang: Optional[str] = Field(default=None, index=True)
    referrer_host: Optional[str] = Field(default=None, index=True)
    visitor_id: str = Field(index=True)
    created_at: datetime = Field(default_factory=datetime.utcnow, index=True)
