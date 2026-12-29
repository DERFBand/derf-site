"""Async persistence helpers for catalogue rows and users."""

from __future__ import annotations

import re
from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any

from sqlalchemy.orm import selectinload
from sqlmodel import select

from app.catalog_loader import catalog_constants, catalog_media_seed
from app.core.security import get_password_hash
from app.db.columns import col
from app.db.session import AsyncSessionLocal
from app.media_albums import PHOTO_CATALOG_LANGS, photo_album_key, translated_photo_album_title
from app.media_video_titles import translated_video_title
from app.models import (
    Event,
    EventTranslation,
    MediaItem,
    MediaItemTranslation,
    PressItem,
    PressItemTranslation,
    Release,
    ReleaseStreamingLink,
    ReleaseTranslation,
    SiteLink,
    SiteSetting,
    Song,
    User,
)

if TYPE_CHECKING:
    from collections.abc import Iterable

    from sqlmodel.ext.asyncio.session import AsyncSession

_CATALOG = catalog_constants()
CATALOG_LANGS = tuple(_CATALOG["catalog_langs"])
MEDIA_SEED = catalog_media_seed()
MEDIA_CAPTIONS = {seed["url"]: seed["captions"] for seed in MEDIA_SEED if seed.get("captions")}
MEDIA_TITLES = {seed["url"]: seed["titles"] for seed in MEDIA_SEED if seed.get("titles")}

VK_VIDEO_OWNER_ID = _CATALOG["vk_video_owner_id"]
RELEASE_PLAYBACK_URLS = _CATALOG["release_playback_urls"]
STREAMING_SERVICES = tuple(_CATALOG["streaming_services"])
RELEASE_STREAMING_URLS = _CATALOG["release_streaming_urls"]
SITE_LINK_LABELS = _CATALOG["site_link_labels"]


def _vk_playback_from_image(image_url: str | None) -> str | None:
    """Vk playback from image."""

    match = re.search(r"vk-(\d+)\.jpg", image_url or "")
    if not match:
        return None
    return f"https://vkvideo.ru/video-{VK_VIDEO_OWNER_ID}_{match.group(1)}"


def _streaming_links_payload(links: Iterable[Any]) -> list[dict[str, str]]:
    """Streaming links payload."""

    ordered = sorted(links, key=lambda item: (item.sort_order, item.id or 0))
    return [{"service": item.service, "url": item.url} for item in ordered]


def _unavailable_streaming_services(links: Iterable[Any]) -> list[str]:
    """Return catalogue services that this single has no published URL for."""
    published = {item.service for item in links}
    return [service for service in STREAMING_SERVICES if service not in published]


async def _store_release_streaming_links(
    session: AsyncSession,
    release: Release,
    urls_by_service: dict[str, str],
) -> None:
    """Write the published streaming URLs for one seeded single.

    A service missing from urls_by_service is removed, so a later seed cannot
    keep a stale destination after a single leaves that platform.
    """
    result = await session.exec(
        select(ReleaseStreamingLink).where(ReleaseStreamingLink.release_id == release.id),
    )
    existing = {row.service: row for row in result.all()}
    published = set(urls_by_service)
    for stale_service, stale_link in existing.items():
        if stale_service not in published:
            await session.delete(stale_link)
    for sort_order, service in enumerate(STREAMING_SERVICES):
        url = urls_by_service.get(service)
        if not url:
            continue
        stored_link = existing.get(service)
        if stored_link is None:
            session.add(
                ReleaseStreamingLink(
                    release_id=release.id,
                    service=service,
                    url=url,
                    sort_order=sort_order,
                ),
            )
            continue
        stored_link.url = url
        stored_link.sort_order = sort_order
        session.add(stored_link)


def _song_playback_url(seed: dict[str, Any]) -> str | None:
    """Song playback url."""

    if seed.get("slug") == "vollstandig":
        return "https://www.youtube.com/watch?v=TTzgTo5lWBg"
    return _vk_playback_from_image(seed.get("image_url"))


SONG_DURATION_PATTERN = re.compile(r"^\d+:\d{2}$")
SONG_VIDEO_DURATIONS = {
    item["thumbnail_url"]: item["caption"]
    for item in MEDIA_SEED
    if item.get("media_type") == "video"
    and SONG_DURATION_PATTERN.fullmatch(item.get("caption") or "")
}


def _song_duration(seed: dict[str, Any]) -> str | None:
    """Return the studio duration, or the published catalogue video length.

    Hideout and Vollständig keep the studio-single lengths. Other songs use
    the duration already stored as the matching gallery video caption.
    """
    return seed.get("duration") or SONG_VIDEO_DURATIONS.get(seed.get("image_url"))


def normalize_catalog_lang(lang: str | None) -> str | None:
    """Map a site locale onto the language code stored with catalog rows."""
    if not lang:
        return None
    value = lang.strip().replace("_", "-").lower()
    if value in {"en", "en-gb", "en-us"}:
        return "en"
    if value in CATALOG_LANGS:
        return value
    return value


def localized_media_caption(item: MediaItem, lang: str | None) -> str | None:
    """Return the caption for the requested catalogue language.

    English stays on the stored caption. Other languages come from the seed
    map when that row has one. Rows without that map keep the stored caption.
    """
    captions = MEDIA_CAPTIONS.get(item.url)
    catalog_lang = normalize_catalog_lang(lang)
    if captions and catalog_lang in captions:
        return str(captions[catalog_lang])
    return item.caption


SONG_RECORDING_CREDITS = _CATALOG["song_recording_credits"]


def localized_song_recording_credit(song: Song, lang: str | None) -> str | None:
    """Return the studio recording credit for the requested catalogue language."""
    if not song.recording_credit:
        return None
    catalog_lang = normalize_catalog_lang(lang) or "en"
    return str(SONG_RECORDING_CREDITS[catalog_lang])


def localized_media_title(item: MediaItem, lang: str | None) -> str | None:
    """Return the title for the requested catalogue language.

    When the seed row carries per-language titles, use that map. Video titles
    keep the published song name and rewrite venue and city phrases for that
    language. Other rows keep the stored title.
    """
    titles = MEDIA_TITLES.get(item.url)
    catalog_lang = normalize_catalog_lang(lang)
    if titles and catalog_lang in titles:
        return str(titles[catalog_lang])
    if item.media_type == "video":
        return translated_video_title(item.title, catalog_lang)
    return item.title


def _pick_translation(translations: Iterable[Any], lang: str | None) -> Any:
    """Pick translation."""

    translations = list(translations or [])
    if not translations:
        return None
    wanted = normalize_catalog_lang(lang)
    if wanted:
        for translation in translations:
            if normalize_catalog_lang(getattr(translation, "lang", None)) == wanted:
                return translation
        return None
    for preferred in ("ru", "en", "de", "fr"):
        for translation in translations:
            if normalize_catalog_lang(getattr(translation, "lang", None)) == preferred:
                return translation
    return translations[0]


def _localized_photo_fields(
    item: MediaItem, catalog_lang: str | None,
) -> tuple[str | None, str | None, str | None]:
    """Return title, alt_text, and caption for one public photo row."""
    title = item.title
    alt_text = item.alt_text
    caption = item.caption
    if item.media_type != "photo" or item.lang is not None or not catalog_lang:
        return title, alt_text, caption
    translation = _pick_translation(item.translations, catalog_lang)
    if translation is None or not translation.title:
        return title, alt_text, caption
    title = translation.title
    if item.url == "/assets/bg-hero.jpg":
        alt_text = translation.alt_text or item.alt_text
        return title, alt_text, caption
    alt_text = translation.alt_text or translation.title
    caption = translation.caption or translation.title
    return title, alt_text, caption


async def _sync_photo_album_translations(
    session: AsyncSession,
    item: MediaItem,
    legacy_title: str,
) -> None:
    """Write album_key and per-language titles for one seeded gallery photo."""
    album = photo_album_key(legacy_title)
    if album is None:
        return
    english_title = translated_photo_album_title(album, "en")
    item.album_key = album
    item.title = english_title
    if item.url != "/assets/bg-hero.jpg":
        item.alt_text = english_title
        item.caption = english_title
    for lang in PHOTO_CATALOG_LANGS:
        album_title = translated_photo_album_title(album, lang)
        translation_result = await session.exec(
            select(MediaItemTranslation).where(
                MediaItemTranslation.media_item_id == item.id,
                MediaItemTranslation.lang == lang,
            ),
        )
        translation = translation_result.first()
        if translation is None:
            translation = MediaItemTranslation(media_item_id=item.id, lang=lang)
        translation.title = album_title
        if item.url == "/assets/bg-hero.jpg":
            translation.alt_text = item.alt_text
            translation.caption = None
        else:
            translation.alt_text = album_title
            translation.caption = album_title
        session.add(translation)


async def get_user_by_username(username: str) -> User | None:
    """Return user by username."""

    async with AsyncSessionLocal() as session:
        result = await session.exec(select(User).where(User.username == username))
        return result.first()


async def get_user_by_email(email: str) -> User | None:
    """Return user by email."""

    async with AsyncSessionLocal() as session:
        result = await session.exec(select(User).where(User.email == email))
        return result.first()


async def get_user_by_id(user_id: int) -> User | None:
    """Return user by id."""

    async with AsyncSessionLocal() as session:
        result = await session.exec(select(User).where(User.id == user_id))
        return result.first()


async def create_user(user: User) -> User:
    """Create user."""

    async with AsyncSessionLocal() as session:
        session.add(user)
        await session.commit()
        await session.refresh(user)
        return user


async def promote_superuser(user_id: int) -> None:
    """Promote superuser."""

    async with AsyncSessionLocal() as session:
        user = await session.get(User, user_id)
        if user is None:
            return
        user.is_superuser = True
        session.add(user)
        await session.commit()


async def list_users() -> list[User]:
    """List users."""

    async with AsyncSessionLocal() as session:
        result = await session.exec(select(User).order_by(User.id))
        return list(result.all())


async def count_superusers(*, exclude_user_id: int | None = None) -> int:
    """Count superusers."""

    async with AsyncSessionLocal() as session:
        statement = select(User).where(col(User.is_superuser).is_(True))
        if exclude_user_id is not None:
            statement = statement.where(User.id != exclude_user_id)
        result = await session.exec(statement)
        return len(result.all())


async def update_user_admin_flags(
    user_id: int,
    *,
    is_superuser: bool | None = None,
    is_active: bool | None = None,
) -> User | None:
    """Update user admin flags."""

    async with AsyncSessionLocal() as session:
        user = await session.get(User, user_id)
        if user is None:
            return None
        if is_superuser is not None:
            user.is_superuser = is_superuser
        if is_active is not None:
            user.is_active = is_active
        session.add(user)
        await session.commit()
        await session.refresh(user)
        return user


async def ensure_user(
    username: str, email: str | None, password: str, is_superuser: bool = False,
) -> User:
    """Ensure user."""

    existing = await get_user_by_username(username)
    if existing:
        return existing
    return await create_user(
        User(
            username=username,
            email=email,
            hashed_password=get_password_hash(password),
            is_superuser=is_superuser,
        ),
    )


async def create_release_with_translation(
    slug: str,
    release_date: datetime | None,
    title: str | None,
    description: str | None,
    lang: str,
    *,
    external_url: str | None = None,
    cover_url: str | None = None,
    sort_order: int = 0,
) -> Release:
    """Create release with translation."""

    async with AsyncSessionLocal() as session:
        result = await session.exec(select(Release).where(Release.slug == slug))
        release = result.first()
        if not release:
            release = Release(
                slug=slug,
                release_date=release_date,
                external_url=external_url,
                cover_url=cover_url,
                sort_order=sort_order,
            )
            session.add(release)
            await session.commit()
            await session.refresh(release)
        else:
            release.release_date = release_date or release.release_date
            release.external_url = external_url or release.external_url
            release.cover_url = cover_url or release.cover_url
            release.sort_order = sort_order if sort_order is not None else release.sort_order
            session.add(release)
            await session.commit()

        tr_result = await session.exec(
            select(ReleaseTranslation).where(
                ReleaseTranslation.release_id == release.id,
                ReleaseTranslation.lang == lang,
            ),
        )
        translation = tr_result.first()
        if not translation:
            translation = ReleaseTranslation(
                release_id=release.id, lang=lang, title=title, description=description,
            )
        else:
            translation.title = title or translation.title
            translation.description = description or translation.description
        session.add(translation)
        await session.commit()
        return release


async def list_releases(lang: str | None = None) -> list[dict[str, Any]]:
    """List releases."""

    lang = normalize_catalog_lang(lang)
    async with AsyncSessionLocal() as session:
        result = await session.exec(
            select(Release)
            .options(selectinload(Release.translations), selectinload(Release.streaming_links))
            .order_by(col(Release.release_date).desc().nullslast(), col(Release.id).desc()),
        )
        items = []
        for release in result.all():
            translation = _pick_translation(release.translations, lang)
            items.append(
                {
                    "id": release.id,
                    "slug": release.slug,
                    "external_url": release.external_url,
                    "playback_url": release.playback_url,
                    "cover_url": release.cover_url,
                    "release_date": release.release_date.isoformat()
                    if release.release_date
                    else None,
                    "sort_order": release.sort_order,
                    "title": getattr(translation, "title", None),
                    "description": getattr(translation, "description", None),
                    "streaming_links": _streaming_links_payload(release.streaming_links),
                    "unavailable_services": _unavailable_streaming_services(
                        release.streaming_links,
                    ),
                },
            )
        return items


SONG_SLUG_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def _public_song_dict(song: Song, lang: str | None) -> dict[str, Any]:
    """Public song dict."""

    return {
        "id": song.id,
        "slug": song.slug,
        "title": song.title,
        "language": song.language,
        "author": song.author,
        "year_label": song.year_label,
        "source_url": song.source_url,
        "lyrics": song.lyrics,
        "playback_url": song.playback_url,
        "duration": song.duration,
        "recording_credit": localized_song_recording_credit(song, lang),
        "is_live": song.is_live,
        "sort_order": song.sort_order,
        "image_url": song.image_url,
    }


async def list_songs(lang: str | None = None) -> list[dict[str, Any]]:
    """Return the public song catalogue in published order."""
    async with AsyncSessionLocal() as session:
        result = await session.exec(
            select(Song).order_by(col(Song.sort_order).asc(), col(Song.id).asc()),
        )
        return [_public_song_dict(song, lang) for song in result.all()]


async def get_song_by_slug(slug: str, lang: str | None = None) -> dict[str, Any] | None:
    """Return one published song when the slug matches the catalogue."""
    if not SONG_SLUG_PATTERN.fullmatch(slug):
        return None
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(Song).where(Song.slug == slug))
        song = result.first()
        if not song:
            return None
        return _public_song_dict(song, lang)


async def create_event(
    title: str,
    venue: str | None,
    city: str | None,
    start_at: datetime,
    *,
    _metadata_json: str | None = None,
    ticket_url: str | None = None,
    source_url: str | None = None,
    lang: str = "en",
    description: str | None = None,
) -> Event:
    """Create event."""

    async with AsyncSessionLocal() as session:
        event = Event(
            title=title,
            venue=venue,
            city=city,
            start_at=start_at,
            ticket_url=ticket_url,
            source_url=source_url,
            is_cancelled=False,
        )
        session.add(event)
        await session.commit()
        await session.refresh(event)

        translation = EventTranslation(
            event_id=event.id,
            lang=lang,
            title=title,
            description=description,
            venue=venue,
        )
        session.add(translation)
        await session.commit()
        return event


async def list_events(lang: str | None = None) -> list[dict[str, Any]]:
    """List events."""

    lang = normalize_catalog_lang(lang)
    async with AsyncSessionLocal() as session:
        result = await session.exec(
            select(Event)
            .options(selectinload(Event.translations))
            .order_by(col(Event.start_at).asc()),
        )
        items = []
        for event in result.all():
            translation = _pick_translation(event.translations, lang)
            if lang:
                title = getattr(translation, "title", None) or ""
                venue = getattr(translation, "venue", None)
                city = getattr(translation, "city", None)
                description = getattr(translation, "description", None)
            else:
                title = getattr(translation, "title", None) or event.title
                venue = getattr(translation, "venue", None) or event.venue
                city = getattr(translation, "city", None) or event.city
                description = getattr(translation, "description", None)
            items.append(
                {
                    "id": event.id,
                    "title": title,
                    "venue": venue,
                    "city": city,
                    "start_at": event.start_at.isoformat() if event.start_at else None,
                    "ticket_url": event.ticket_url,
                    "source_url": event.source_url,
                    "is_cancelled": event.is_cancelled,
                    "description": description,
                    "image_url": event.image_url,
                },
            )
        return items


async def update_media_item(
    item_id: int, title: str | None, caption: str | None, is_featured: bool | None,
) -> MediaItem | None:
    """Update media item."""

    async with AsyncSessionLocal() as session:
        item = await session.get(MediaItem, item_id)
        if item is None:
            return None
        if title is not None:
            item.title = title
            item.alt_text = title
        if caption is not None:
            item.caption = caption
        if is_featured is not None:
            if is_featured:
                featured = await session.exec(
                    select(MediaItem).where(col(MediaItem.is_featured).is_(True)),
                )
                for other in featured.all():
                    other.is_featured = False
                    session.add(other)
            item.is_featured = is_featured
        session.add(item)
        await session.commit()
        await session.refresh(item)
        return item


async def save_media_item(item: MediaItem) -> MediaItem:
    """Save media item."""

    async with AsyncSessionLocal() as session:
        session.add(item)
        await session.commit()
        await session.refresh(item)
        return item


async def list_media(
    media_type: str | None = None, featured_only: bool = False, lang: str | None = None,
) -> list[dict[str, Any]]:
    """List media."""

    async with AsyncSessionLocal() as session:
        stmt = (
            select(MediaItem)
            .options(selectinload(MediaItem.translations))
            .order_by(col(MediaItem.is_featured).desc(), col(MediaItem.uploaded_at).desc())
        )
        if media_type:
            stmt = stmt.where(MediaItem.media_type == media_type)
        if featured_only:
            stmt = stmt.where(col(MediaItem.is_featured).is_(True))
        catalog_lang = normalize_catalog_lang(lang)
        if catalog_lang:
            stmt = stmt.where(
                (col(MediaItem.lang) == catalog_lang) | (col(MediaItem.lang).is_(None)),
            )
        result = await session.exec(stmt)
        rows = []
        for item in result.all():
            if (
                item.media_type == "photo"
                and item.lang is None
                and item.album_key
                and catalog_lang
            ):
                album_title = translated_photo_album_title(item.album_key, catalog_lang)
            else:
                album_title = item.title or ""
            if item.media_type == "photo" and item.lang is None:
                photo_title, alt_text, caption = _localized_photo_fields(item, catalog_lang)
                if item.url in MEDIA_TITLES and featured_only:
                    title = localized_media_title(item, catalog_lang)
                    alt_text = title
                else:
                    title = photo_title
            else:
                title = localized_media_title(item, catalog_lang)
                alt_text = title
                caption = localized_media_caption(item, catalog_lang)
            rows.append(
                {
                    "id": item.id,
                    "media_type": item.media_type,
                    "source": item.source,
                    "source_id": item.source_id,
                    "url": item.url,
                    "thumbnail_url": item.thumbnail_url,
                    "title": title,
                    "alt_text": alt_text,
                    "caption": caption,
                    "album_title": album_title,
                    "lang": item.lang,
                    "is_featured": item.is_featured,
                    "uploaded_at": item.uploaded_at.isoformat() if item.uploaded_at else None,
                },
            )
        return rows


def localized_site_link_label(item: SiteLink, lang: str | None) -> str:
    """Return the official-link label for the requested catalogue language.

    Seeded platforms keep per-language names. A link whose key is not in that
    map keeps the stored label.
    """
    labels = SITE_LINK_LABELS.get(item.key)
    catalog_lang = normalize_catalog_lang(lang)
    if labels and catalog_lang in labels:
        return str(labels[catalog_lang])
    return item.label


async def list_site_links(lang: str | None = None) -> list[dict[str, Any]]:
    """Return the active official links with labels for the catalogue language."""
    async with AsyncSessionLocal() as session:
        result = await session.exec(
            select(SiteLink)
            .where(col(SiteLink.is_active).is_(True))
            .order_by(col(SiteLink.sort_order).asc(), col(SiteLink.id).asc()),
        )
        return [
            {
                "id": item.id,
                "key": item.key,
                "label": localized_site_link_label(item, lang),
                "url": item.url,
                "sort_order": item.sort_order,
            }
            for item in result.all()
        ]


async def get_site_settings(lang: str | None = None) -> dict[str, str]:
    """Return site settings."""

    lang = normalize_catalog_lang(lang)
    async with AsyncSessionLocal() as session:
        result = await session.exec(
            select(SiteSetting)
            .where(col(SiteSetting.is_active).is_(True))
            .order_by(col(SiteSetting.id).asc()),
        )
        items = result.all()
        values: dict[str, str] = {}
        for item in items:
            if item.lang is None:
                values[item.key] = item.value
        if lang:
            for item in items:
                if normalize_catalog_lang(item.lang) == lang:
                    values[item.key] = item.value
        return values


async def create_press_item(
    url: str,
    *,
    title: str | None = None,
    kind: str = "article",
    source: str | None = None,
    published_at: datetime | None = None,
    description: str | None = None,
    lang: str = "en",
) -> PressItem:
    """Create press item."""

    async with AsyncSessionLocal() as session:
        result = await session.exec(select(PressItem).where(PressItem.url == url))
        item = result.first()
        if not item:
            item = PressItem(
                url=url,
                title=title,
                kind=kind,
                source=source,
                published_at=published_at,
                description=description,
            )
            session.add(item)
            await session.commit()
            await session.refresh(item)
        tr_result = await session.exec(
            select(PressItemTranslation).where(
                PressItemTranslation.press_item_id == item.id,
                PressItemTranslation.lang == lang,
            ),
        )
        translation = tr_result.first()
        if not translation:
            translation = PressItemTranslation(
                press_item_id=item.id, lang=lang, title=title, description=description,
            )
        else:
            translation.title = title or translation.title
            translation.description = description or translation.description
        session.add(translation)
        await session.commit()
        return item


async def list_press_items(lang: str | None = None) -> list[dict[str, Any]]:
    """List press items."""

    lang = normalize_catalog_lang(lang)
    async with AsyncSessionLocal() as session:
        result = await session.exec(
            select(PressItem)
            .options(selectinload(PressItem.translations))
            .order_by(col(PressItem.published_at).desc().nullslast(), col(PressItem.id).desc()),
        )
        items = []
        for item in result.all():
            translation = _pick_translation(item.translations, lang)
            if lang:
                title = getattr(translation, "title", None)
                description = getattr(translation, "description", None)
            else:
                title = getattr(translation, "title", None) or item.title
                description = getattr(translation, "description", None) or item.description
            items.append(
                {
                    "id": item.id,
                    "title": title,
                    "url": item.url,
                    "kind": item.kind,
                    "source": item.source,
                    "published_at": item.published_at.isoformat() if item.published_at else None,
                    "description": description,
                    "image_url": item.image_url,
                },
            )
        return items


def _event_day_bounds(start_at: datetime) -> tuple[datetime, datetime]:
    """Return the naive midnight range that contains one concert day."""
    naive_start = start_at.replace(tzinfo=None) if start_at.tzinfo else start_at
    day_start = naive_start.replace(hour=0, minute=0, second=0, microsecond=0)
    return day_start, day_start + timedelta(days=1)


def _normalize_event_seed(seed: dict[str, Any]) -> dict[str, Any]:
    """Return one event seed as a record with per-language translations."""
    translations = seed.get("translations") or {"en": {"title": seed["title"]}}
    return {**seed, "translations": translations}
