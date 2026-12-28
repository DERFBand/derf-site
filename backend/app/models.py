"""SQLModel tables for catalogue, forum, chat, and analytics."""

from datetime import datetime

from sqlalchemy import UniqueConstraint
from sqlmodel import Field, Relationship, SQLModel


class Release(SQLModel, table=True):
    """Release."""

    id: int | None = Field(default=None, primary_key=True)
    slug: str = Field(index=True, unique=True)
    external_url: str | None = Field(default=None, index=True)
    playback_url: str | None = None
    cover_url: str | None = None
    release_date: datetime | None = Field(default=None, index=True)
    sort_order: int = Field(default=0, index=True)
    translations: list["ReleaseTranslation"] = Relationship(
        back_populates="release",
    )
    streaming_links: list["ReleaseStreamingLink"] = Relationship(
        back_populates="release",
    )


class ReleaseTranslation(SQLModel, table=True):
    """Release Translation."""

    id: int | None = Field(default=None, primary_key=True)
    release_id: int = Field(foreign_key="release.id", index=True)
    lang: str = Field(index=True)
    title: str | None = None
    description: str | None = None
    release: Release | None = Relationship(back_populates="translations")


class ReleaseStreamingLink(SQLModel, table=True):
    """One published streaming service URL for a studio single."""

    __table_args__ = (UniqueConstraint("release_id", "service"),)

    id: int | None = Field(default=None, primary_key=True)
    release_id: int = Field(foreign_key="release.id", index=True)
    service: str = Field(index=True)
    url: str
    sort_order: int = Field(default=0, index=True)
    release: Release | None = Relationship(back_populates="streaming_links")


class Song(SQLModel, table=True):
    """One published song in the public catalogue.

    Titles stay as the band published them. Studio songs keep the published
    lyric text in `lyrics`. `source_url` remains a credit for the VK article
    or, for a live song, the VK Video archive.
    """

    id: int | None = Field(default=None, primary_key=True)
    slug: str = Field(index=True, unique=True)
    title: str = Field(index=True)
    language: str | None = None
    author: str | None = None
    year_label: str | None = None
    source_url: str | None = None
    lyrics: str | None = None
    playback_url: str | None = None
    duration: str | None = None
    recording_credit: str | None = None
    is_live: bool = Field(default=False, index=True)
    sort_order: int = Field(default=0, index=True)
    image_url: str | None = None


class Event(SQLModel, table=True):
    """Event."""

    id: int | None = Field(default=None, primary_key=True)
    title: str = Field(index=True)
    venue: str | None = Field(default=None, index=True)
    city: str | None = Field(default=None, index=True)
    start_at: datetime = Field(index=True)
    ticket_url: str | None = None
    source_url: str | None = None
    is_cancelled: bool = Field(default=False, index=True)
    image_url: str | None = None
    translations: list["EventTranslation"] = Relationship(back_populates="event")


class EventTranslation(SQLModel, table=True):
    """Event Translation."""

    id: int | None = Field(default=None, primary_key=True)
    event_id: int = Field(foreign_key="event.id", index=True)
    lang: str = Field(index=True)
    title: str | None = None
    description: str | None = None
    city: str | None = None
    venue: str | None = None
    event: Event | None = Relationship(back_populates="translations")


class MediaItem(SQLModel, table=True):
    """Media Item."""

    id: int | None = Field(default=None, primary_key=True)
    media_type: str = Field(index=True)  # photo | video | audio
    source: str = Field(default="local", index=True)  # local | vk | youtube | bandlink
    source_id: str | None = Field(default=None, index=True)
    url: str
    thumbnail_url: str | None = None
    title: str | None = None
    alt_text: str | None = None
    caption: str | None = None
    album_key: str | None = Field(default=None, index=True)
    lang: str | None = Field(default=None, index=True)
    is_featured: bool = Field(default=False, index=True)
    uploaded_at: datetime = Field(default_factory=datetime.utcnow, index=True)
    translations: list["MediaItemTranslation"] = Relationship(back_populates="media_item")


class MediaItemTranslation(SQLModel, table=True):
    """Media Item Translation."""

    id: int | None = Field(default=None, primary_key=True)
    media_item_id: int = Field(foreign_key="mediaitem.id", index=True)
    lang: str = Field(index=True)
    title: str | None = None
    alt_text: str | None = None
    caption: str | None = None
    media_item: MediaItem | None = Relationship(back_populates="translations")


class PressItem(SQLModel, table=True):
    """Press Item."""

    id: int | None = Field(default=None, primary_key=True)
    title: str | None = Field(default=None, index=True)
    url: str = Field(index=True)
    kind: str = Field(default="article", index=True)
    source: str | None = Field(default=None, index=True)
    published_at: datetime | None = Field(default=None, index=True)
    description: str | None = None
    image_url: str | None = None
    translations: list["PressItemTranslation"] = Relationship(back_populates="press_item")


class PressItemTranslation(SQLModel, table=True):
    """Press Item Translation."""

    id: int | None = Field(default=None, primary_key=True)
    press_item_id: int = Field(foreign_key="pressitem.id", index=True)
    lang: str = Field(index=True)
    title: str | None = None
    description: str | None = None
    press_item: PressItem | None = Relationship(back_populates="translations")


class SiteLink(SQLModel, table=True):
    """Site Link."""

    id: int | None = Field(default=None, primary_key=True)
    key: str = Field(index=True, unique=True)
    label: str = Field(index=True)
    url: str
    sort_order: int = Field(default=0, index=True)
    is_active: bool = Field(default=True, index=True)


class SiteSetting(SQLModel, table=True):
    """Site Setting."""

    id: int | None = Field(default=None, primary_key=True)
    key: str = Field(index=True)
    lang: str | None = Field(default=None, index=True)
    value: str
    is_active: bool = Field(default=True, index=True)


class User(SQLModel, table=True):
    """User."""

    id: int | None = Field(default=None, primary_key=True)
    username: str = Field(index=True, unique=True)
    email: str | None = Field(default=None, index=True, unique=True)
    hashed_password: str | None = None
    display_name: str | None = None
    vk_user_id: int | None = Field(default=None, index=True, unique=True)
    is_active: bool = True
    is_superuser: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow, index=True)


class Thread(SQLModel, table=True):
    """Thread."""

    id: int | None = Field(default=None, primary_key=True)
    title: str = Field(index=True)
    created_by_id: int | None = Field(default=None, foreign_key="user.id", index=True)
    source_url: str | None = None
    vk_post_id: int | None = Field(default=None, index=True, unique=True)
    created_at: datetime = Field(default_factory=datetime.utcnow, index=True)


class Post(SQLModel, table=True):
    """Post."""

    id: int | None = Field(default=None, primary_key=True)
    thread_id: int = Field(foreign_key="thread.id", index=True)
    author_id: int | None = Field(default=None, foreign_key="user.id", index=True)
    author_name: str | None = None
    vk_user_id: int | None = Field(default=None, index=True)
    vk_comment_id: int | None = Field(default=None, index=True, unique=True)
    source_url: str | None = None
    parent_id: int | None = Field(default=None, foreign_key="post.id", index=True)
    content: str
    created_at: datetime = Field(default_factory=datetime.utcnow, index=True)
    edited_at: datetime | None = None


class ChatMessage(SQLModel, table=True):
    """Chat Message."""

    id: int | None = Field(default=None, primary_key=True)
    room: str = Field(index=True)
    sender_id: int | None = Field(default=None, index=True)
    content: str
    sent_at: datetime = Field(default_factory=datetime.utcnow, index=True)


class PageView(SQLModel, table=True):
    """Page View."""

    id: int | None = Field(default=None, primary_key=True)
    path: str = Field(index=True)
    lang: str | None = Field(default=None, index=True)
    referrer_host: str | None = Field(default=None, index=True)
    visitor_id: str = Field(index=True)
    created_at: datetime = Field(default_factory=datetime.utcnow, index=True)
