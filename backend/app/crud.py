from __future__ import annotations

from collections import Counter
import re
from datetime import datetime, timedelta
from typing import Iterable, List, Optional

from sqlalchemy.orm import selectinload
from sqlmodel import select

from app.db.session import AsyncSessionLocal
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
from app.core.security import get_password_hash
from app.catalog_loader import (
    catalog_archive_press_urls,
    catalog_constants,
    catalog_events_seed,
    catalog_media_seed,
    catalog_press_seed,
    catalog_releases_seed,
    catalog_site_links_seed,
    catalog_site_settings_seed,
    catalog_songs_seed,
)
from app.media_albums import PHOTO_CATALOG_LANGS, photo_album_key, translated_photo_album_title
from app.media_video_titles import translated_video_title
from app.song_lyrics import PUBLISHED_SONG_LYRICS

_CATALOG = catalog_constants()
CATALOG_LANGS = tuple(_CATALOG["catalog_langs"])
MEDIA_SEED = catalog_media_seed()
MEDIA_CAPTIONS = {
    seed["url"]: seed["captions"]
    for seed in MEDIA_SEED
    if seed.get("captions")
}
MEDIA_TITLES = {
    seed["url"]: seed["titles"]
    for seed in MEDIA_SEED
    if seed.get("titles")
}

VK_VIDEO_OWNER_ID = _CATALOG["vk_video_owner_id"]
RELEASE_PLAYBACK_URLS = _CATALOG["release_playback_urls"]
STREAMING_SERVICES = tuple(_CATALOG["streaming_services"])
RELEASE_STREAMING_URLS = _CATALOG["release_streaming_urls"]
SITE_LINK_LABELS = _CATALOG["site_link_labels"]


def _vk_playback_from_image(image_url: Optional[str]) -> Optional[str]:
    match = re.search(r"vk-(\d+)\.jpg", image_url or "")
    if not match:
        return None
    return f"https://vkvideo.ru/video-{VK_VIDEO_OWNER_ID}_{match.group(1)}"


def _streaming_links_payload(links: Iterable) -> List[dict]:
    ordered = sorted(links, key=lambda item: (item.sort_order, item.id or 0))
    return [{"service": item.service, "url": item.url} for item in ordered]


def _unavailable_streaming_services(links: Iterable) -> List[str]:
    """Return catalogue services that this single has no published URL for."""
    published = {item.service for item in links}
    return [service for service in STREAMING_SERVICES if service not in published]


async def _store_release_streaming_links(session, release: Release, urls_by_service: dict) -> None:
    """Write the published streaming URLs for one seeded single.

    A service missing from urls_by_service is removed, so a later seed cannot
    keep a stale destination after a single leaves that platform.
    """
    result = await session.exec(
        select(ReleaseStreamingLink).where(ReleaseStreamingLink.release_id == release.id)
    )
    existing = {row.service: row for row in result.all()}
    published = set(urls_by_service)
    for service, row in existing.items():
        if service not in published:
            await session.delete(row)
    for sort_order, service in enumerate(STREAMING_SERVICES):
        url = urls_by_service.get(service)
        if not url:
            continue
        row = existing.get(service)
        if row is None:
            row = ReleaseStreamingLink(release_id=release.id, service=service)
        row.url = url
        row.sort_order = sort_order
        session.add(row)


def _song_playback_url(seed: dict) -> Optional[str]:
    if seed.get("slug") == "vollstandig":
        return "https://www.youtube.com/watch?v=TTzgTo5lWBg"
    return _vk_playback_from_image(seed.get("image_url"))


SONG_DURATION_PATTERN = re.compile(r"^\d+:\d{2}$")
SONG_VIDEO_DURATIONS = {
    item["thumbnail_url"]: item["caption"]
    for item in MEDIA_SEED
    if item.get("media_type") == "video" and SONG_DURATION_PATTERN.fullmatch(item.get("caption") or "")
}


def _song_duration(seed: dict) -> Optional[str]:
    """Return the studio duration, or the published catalogue video length.

    Hideout and Vollständig keep the studio-single lengths. Other songs use
    the duration already stored as the matching gallery video caption.
    """
    return seed.get("duration") or SONG_VIDEO_DURATIONS.get(seed.get("image_url"))


def normalize_catalog_lang(lang: Optional[str]) -> Optional[str]:
    """Map a site locale onto the language code stored with catalog rows."""
    if not lang:
        return None
    value = lang.strip().replace("_", "-").lower()
    if value in {"en", "en-gb", "en-us"}:
        return "en"
    if value in CATALOG_LANGS:
        return value
    return value


def localized_media_caption(item: MediaItem, lang: Optional[str]) -> Optional[str]:
    """Return the caption for the requested catalogue language.

    English stays on the stored caption. Other languages come from the seed
    map when that row has one. Rows without that map keep the stored caption.
    """
    captions = MEDIA_CAPTIONS.get(item.url)
    catalog_lang = normalize_catalog_lang(lang)
    if captions and catalog_lang in captions:
        return captions[catalog_lang]
    return item.caption


SONG_RECORDING_CREDITS = _CATALOG["song_recording_credits"]


def localized_song_recording_credit(song: Song, lang: Optional[str]) -> Optional[str]:
    """Return the studio recording credit for the requested catalogue language."""
    if not song.recording_credit:
        return None
    catalog_lang = normalize_catalog_lang(lang) or "en"
    return SONG_RECORDING_CREDITS[catalog_lang]


def localized_media_title(item: MediaItem, lang: Optional[str]) -> Optional[str]:
    """Return the title for the requested catalogue language.

    When the seed row carries per-language titles, use that map. Video titles
    keep the published song name and rewrite venue and city phrases for that
    language. Other rows keep the stored title.
    """
    titles = MEDIA_TITLES.get(item.url)
    catalog_lang = normalize_catalog_lang(lang)
    if titles and catalog_lang in titles:
        return titles[catalog_lang]
    if item.media_type == "video":
        return translated_video_title(item.title, catalog_lang)
    return item.title


def _pick_translation(translations: Iterable, lang: Optional[str]):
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


def _localized_photo_fields(item: MediaItem, catalog_lang: Optional[str]) -> tuple[Optional[str], Optional[str], Optional[str]]:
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


async def _sync_photo_album_translations(session, item: MediaItem, legacy_title: str) -> None:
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
            )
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


async def get_user_by_username(username: str) -> Optional[User]:
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(User).where(User.username == username))
        return result.first()


async def get_user_by_email(email: str) -> Optional[User]:
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(User).where(User.email == email))
        return result.first()


async def get_user_by_id(user_id: int) -> Optional[User]:
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(User).where(User.id == user_id))
        return result.first()


async def create_user(user: User) -> User:
    async with AsyncSessionLocal() as session:
        session.add(user)
        await session.commit()
        await session.refresh(user)
        return user


async def promote_superuser(user_id: int) -> None:
    async with AsyncSessionLocal() as session:
        user = await session.get(User, user_id)
        if user is None:
            return
        user.is_superuser = True
        session.add(user)
        await session.commit()


async def ensure_user(username: str, email: Optional[str], password: str, is_superuser: bool = False) -> User:
    existing = await get_user_by_username(username)
    if existing:
        return existing
    return await create_user(
        User(
            username=username,
            email=email,
            hashed_password=get_password_hash(password),
            is_superuser=is_superuser,
        )
    )


async def create_release_with_translation(
    slug: str,
    release_date: Optional[datetime],
    title: Optional[str],
    description: Optional[str],
    lang: str,
    external_url: Optional[str] = None,
    cover_url: Optional[str] = None,
    sort_order: int = 0,
) -> Release:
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
            )
        )
        translation = tr_result.first()
        if not translation:
            translation = ReleaseTranslation(release_id=release.id, lang=lang, title=title, description=description)
        else:
            translation.title = title or translation.title
            translation.description = description or translation.description
        session.add(translation)
        await session.commit()
        return release


async def list_releases(lang: Optional[str] = None) -> List[dict]:
    lang = normalize_catalog_lang(lang)
    async with AsyncSessionLocal() as session:
        result = await session.exec(
            select(Release)
            .options(selectinload(Release.translations), selectinload(Release.streaming_links))
            .order_by(Release.release_date.desc().nullslast(), Release.id.desc())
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
                    "release_date": release.release_date.isoformat() if release.release_date else None,
                    "sort_order": release.sort_order,
                    "title": getattr(translation, "title", None),
                    "description": getattr(translation, "description", None),
                    "streaming_links": _streaming_links_payload(release.streaming_links),
                    "unavailable_services": _unavailable_streaming_services(release.streaming_links),
                }
            )
        return items


SONG_SLUG_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def _public_song_dict(song: Song, lang: Optional[str]) -> dict:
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


async def list_songs(lang: Optional[str] = None) -> List[dict]:
    """Return the public song catalogue in published order."""
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(Song).order_by(Song.sort_order.asc(), Song.id.asc()))
        return [_public_song_dict(song, lang) for song in result.all()]


async def get_song_by_slug(slug: str, lang: Optional[str] = None) -> Optional[dict]:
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
    venue: Optional[str],
    city: Optional[str],
    start_at: datetime,
    metadata_json: Optional[str] = None,
    ticket_url: Optional[str] = None,
    source_url: Optional[str] = None,
    lang: str = "en",
    description: Optional[str] = None,
) -> Event:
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


async def list_events(lang: Optional[str] = None) -> List[dict]:
    lang = normalize_catalog_lang(lang)
    async with AsyncSessionLocal() as session:
        result = await session.exec(
            select(Event).options(selectinload(Event.translations)).order_by(Event.start_at.asc())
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
                }
            )
        return items


async def update_media_item(item_id: int, title: Optional[str], caption: Optional[str], is_featured: Optional[bool]) -> Optional[MediaItem]:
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
                featured = await session.exec(select(MediaItem).where(MediaItem.is_featured.is_(True)))
                for other in featured.all():
                    other.is_featured = False
                    session.add(other)
            item.is_featured = is_featured
        session.add(item)
        await session.commit()
        await session.refresh(item)
        return item


async def save_media_item(item: MediaItem) -> MediaItem:
    async with AsyncSessionLocal() as session:
        session.add(item)
        await session.commit()
        await session.refresh(item)
        return item


async def list_media(media_type: Optional[str] = None, featured_only: bool = False, lang: Optional[str] = None) -> List[dict]:
    async with AsyncSessionLocal() as session:
        stmt = (
            select(MediaItem)
            .options(selectinload(MediaItem.translations))
            .order_by(MediaItem.is_featured.desc(), MediaItem.uploaded_at.desc())
        )
        if media_type:
            stmt = stmt.where(MediaItem.media_type == media_type)
        if featured_only:
            stmt = stmt.where(MediaItem.is_featured.is_(True))
        catalog_lang = normalize_catalog_lang(lang)
        if catalog_lang:
            stmt = stmt.where((MediaItem.lang == catalog_lang) | (MediaItem.lang.is_(None)))
        result = await session.exec(stmt)
        rows = []
        for item in result.all():
            album_title = item.title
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
                }
            )
        return rows


def localized_site_link_label(item: SiteLink, lang: Optional[str]) -> str:
    """Return the official-link label for the requested catalogue language.

    Seeded platforms keep per-language names. A link whose key is not in that
    map keeps the stored label.
    """
    labels = SITE_LINK_LABELS.get(item.key)
    catalog_lang = normalize_catalog_lang(lang)
    if labels and catalog_lang in labels:
        return labels[catalog_lang]
    return item.label


async def list_site_links(lang: Optional[str] = None) -> List[dict]:
    """Return the active official links with labels for the catalogue language."""
    async with AsyncSessionLocal() as session:
        result = await session.exec(
            select(SiteLink)
            .where(SiteLink.is_active.is_(True))
            .order_by(SiteLink.sort_order.asc(), SiteLink.id.asc())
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


async def get_site_settings(lang: Optional[str] = None) -> dict[str, str]:
    lang = normalize_catalog_lang(lang)
    async with AsyncSessionLocal() as session:
        result = await session.exec(
            select(SiteSetting)
            .where(SiteSetting.is_active.is_(True))
            .order_by(SiteSetting.id.asc())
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
    title: Optional[str] = None,
    kind: str = "article",
    source: Optional[str] = None,
    published_at: Optional[datetime] = None,
    description: Optional[str] = None,
    lang: str = "en",
) -> PressItem:
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(PressItem).where(PressItem.url == url))
        item = result.first()
        if not item:
            item = PressItem(url=url, title=title, kind=kind, source=source, published_at=published_at, description=description)
            session.add(item)
            await session.commit()
            await session.refresh(item)
        tr_result = await session.exec(
            select(PressItemTranslation).where(
                PressItemTranslation.press_item_id == item.id,
                PressItemTranslation.lang == lang,
            )
        )
        translation = tr_result.first()
        if not translation:
            translation = PressItemTranslation(press_item_id=item.id, lang=lang, title=title, description=description)
        else:
            translation.title = title or translation.title
            translation.description = description or translation.description
        session.add(translation)
        await session.commit()
        return item


async def list_press_items(lang: Optional[str] = None) -> List[dict]:
    lang = normalize_catalog_lang(lang)
    async with AsyncSessionLocal() as session:
        result = await session.exec(
            select(PressItem).options(selectinload(PressItem.translations)).order_by(PressItem.published_at.desc().nullslast(), PressItem.id.desc())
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
                }
            )
        return items


def _event_day_bounds(start_at: datetime) -> tuple[datetime, datetime]:
    """Return the naive midnight range that contains one concert day."""
    day_start = datetime(start_at.year, start_at.month, start_at.day)
    return day_start, day_start + timedelta(days=1)


def _normalize_event_seed(seed: dict) -> dict:
    """Return one event seed as a record with per-language translations."""
    translations = seed.get("translations") or {"en": {"title": seed["title"]}}
    return {**seed, "translations": translations}


async def seed_default_content() -> None:
    """Insert or correct the public catalogue rows the site ships with.

    A second run overwrites titles, covers, dates, image_url values, song
    fields, and official-link labels, URLs, and sort order that an earlier
    seed left empty or wrong. Visitor-facing pages read those fields.
    """
    release_seed = catalog_releases_seed()
    song_seed = catalog_songs_seed()
    event_seed = catalog_events_seed()
    press_seed = catalog_press_seed()
    archive_press_urls = catalog_archive_press_urls()
    site_link_seed = catalog_site_links_seed()
    site_setting_seed = catalog_site_settings_seed()

    async with AsyncSessionLocal() as session:
        for seed in release_seed:
            release_date = datetime.fromisoformat(seed["release_date"])
            result = await session.exec(select(Release).where(Release.slug == seed["slug"]))
            release = result.first()
            if not release:
                release = Release(slug=seed["slug"])
                session.add(release)
                await session.commit()
                await session.refresh(release)
            release.external_url = seed["external_url"]
            release.playback_url = RELEASE_PLAYBACK_URLS.get(seed["slug"])
            release.cover_url = seed["cover_url"]
            release.release_date = release_date
            release.sort_order = seed["sort_order"]
            session.add(release)
            await session.commit()
            for lang in CATALOG_LANGS:
                tr_result = await session.exec(
                    select(ReleaseTranslation).where(
                        ReleaseTranslation.release_id == release.id,
                        ReleaseTranslation.lang == lang,
                    )
                )
                translation = tr_result.first()
                if not translation:
                    translation = ReleaseTranslation(release_id=release.id, lang=lang)
                translation.title = seed["title"]
                translation.description = seed["descriptions"][lang]
                session.add(translation)
            await _store_release_streaming_links(
                session,
                release,
                RELEASE_STREAMING_URLS.get(seed["slug"], {}),
            )
            await session.commit()

        for seed in song_seed:
            result = await session.exec(select(Song).where(Song.slug == seed["slug"]))
            song = result.first()
            if not song:
                song = Song(slug=seed["slug"], title=seed["title"])
            song.title = seed["title"]
            song.language = seed.get("language")
            song.author = seed.get("author")
            song.year_label = seed.get("year_label")
            song.source_url = seed.get("source_url")
            song.lyrics = PUBLISHED_SONG_LYRICS.get(seed["slug"])
            song.playback_url = _song_playback_url(seed)
            song.duration = _song_duration(seed)
            if seed.get("recording_credit"):
                song.recording_credit = SONG_RECORDING_CREDITS["en"]
            else:
                song.recording_credit = None
            song.is_live = seed.get("is_live", False)
            song.sort_order = seed["sort_order"]
            song.image_url = seed.get("image_url")
            session.add(song)
            await session.commit()

        unique_event_source_urls = {
            source_url
            for source_url, count in Counter(
                raw_seed.get("source_url") for raw_seed in event_seed if raw_seed.get("source_url")
            ).items()
            if count == 1
        }

        for raw_seed in event_seed:
            seed = _normalize_event_seed(raw_seed)
            start_at = datetime.fromisoformat(seed["start_at"])
            day_start, day_end = _event_day_bounds(start_at)
            result = await session.exec(
                select(Event)
                .where(Event.start_at >= day_start, Event.start_at < day_end)
                .order_by(Event.id.asc())
            )
            same_day = list(result.all())
            event = same_day[0] if same_day else None
            for duplicate in same_day[1:]:
                translation_rows = await session.exec(
                    select(EventTranslation).where(EventTranslation.event_id == duplicate.id)
                )
                for translation in translation_rows.all():
                    await session.delete(translation)
                await session.delete(duplicate)
            if same_day[1:]:
                await session.commit()
            source_url = seed.get("source_url")
            if not event and source_url and source_url in unique_event_source_urls:
                source_matches = list(
                    (
                        await session.exec(
                            select(Event)
                            .where(Event.source_url == source_url)
                            .order_by(Event.id.asc())
                        )
                    ).all()
                )
                if len(source_matches) == 1:
                    event = source_matches[0]
            if not event:
                event = Event(
                    title=seed["title"],
                    venue=seed["venue"],
                    city=seed["city"],
                    start_at=start_at,
                    ticket_url=seed.get("ticket_url"),
                    source_url=source_url,
                    image_url=seed.get("image_url"),
                )
                session.add(event)
                await session.commit()
                await session.refresh(event)
            else:
                event.title = seed["title"]
                event.venue = seed["venue"]
                event.city = seed["city"]
                event.start_at = start_at
                event.ticket_url = seed.get("ticket_url")
                event.source_url = seed.get("source_url")
                event.image_url = seed.get("image_url")
                session.add(event)
                await session.commit()
            for lang, fields in seed["translations"].items():
                tr_result = await session.exec(
                    select(EventTranslation).where(
                        EventTranslation.event_id == event.id,
                        EventTranslation.lang == lang,
                    )
                )
                translation = tr_result.first()
                if not translation:
                    translation = EventTranslation(event_id=event.id, lang=lang)
                translation.title = fields.get("title")
                translation.description = fields.get("description")
                translation.city = fields.get("city")
                translation.venue = fields.get("venue")
                session.add(translation)
                await session.commit()

        archive_rows = await session.exec(
            select(PressItem).where(
                (PressItem.kind == "video_archive") | (PressItem.url.in_(archive_press_urls))
            )
        )
        for archive in archive_rows.all():
            translations = await session.exec(
                select(PressItemTranslation).where(PressItemTranslation.press_item_id == archive.id)
            )
            for translation in translations.all():
                await session.delete(translation)
            await session.delete(archive)
        await session.commit()

        for seed in press_seed:
            published_at = datetime.fromisoformat(seed["published_at"])
            original_title = seed["translations"].get("ru") or seed["translations"]["en"]
            result = await session.exec(select(PressItem).where(PressItem.url == seed["url"]))
            item = result.first()
            if not item:
                item = PressItem(
                    url=seed["url"],
                    title=original_title,
                    kind=seed["kind"],
                    source=seed["source"],
                    published_at=published_at,
                    image_url=seed.get("image_url"),
                )
                session.add(item)
                await session.commit()
                await session.refresh(item)
            else:
                item.title = original_title
                item.kind = seed["kind"]
                item.source = seed["source"]
                item.published_at = published_at
                item.image_url = seed.get("image_url")
                session.add(item)
                await session.commit()
            for lang, title in seed["translations"].items():
                tr_result = await session.exec(
                    select(PressItemTranslation).where(
                        PressItemTranslation.press_item_id == item.id,
                        PressItemTranslation.lang == lang,
                    )
                )
                translation = tr_result.first()
                if not translation:
                    session.add(PressItemTranslation(press_item_id=item.id, lang=lang, title=title))
                    await session.commit()
                    continue
                translation.title = title
                session.add(translation)
                await session.commit()

        placeholder_rows = await session.exec(
            select(MediaItem).where(MediaItem.url == "/assets/logo-placeholder.svg")
        )
        for placeholder in placeholder_rows.all():
            await session.delete(placeholder)
        await session.commit()

        existing_media = (await session.exec(select(MediaItem))).all()
        existing_by_url = {item.url: item for item in existing_media}
        for seed in MEDIA_SEED:
            item = existing_by_url.get(seed["url"])
            if item is None:
                item = MediaItem(**{key: value for key, value in seed.items() if key not in {"captions", "titles"}})
                session.add(item)
                existing_by_url[seed["url"]] = item
                await session.flush()
                if item.media_type == "photo" and seed.get("lang") is None:
                    await _sync_photo_album_translations(session, item, seed["title"])
                continue
            item.media_type = seed["media_type"]
            item.source = seed["source"]
            item.source_id = seed.get("source_id")
            item.thumbnail_url = seed.get("thumbnail_url")
            item.title = seed["title"]
            item.alt_text = seed["alt_text"]
            item.caption = seed["caption"]
            item.lang = seed["lang"]
            item.is_featured = seed["is_featured"]
            session.add(item)
            await session.flush()
            if item.media_type == "photo" and seed.get("lang") is None:
                await _sync_photo_album_translations(session, item, seed["title"])
        await session.commit()

        for seed in site_link_seed:
            result = await session.exec(select(SiteLink).where(SiteLink.key == seed["key"]))
            existing = result.first()
            if existing is None:
                session.add(SiteLink(**seed))
            else:
                existing.label = seed["label"]
                existing.url = seed["url"]
                existing.sort_order = seed["sort_order"]
                session.add(existing)
            await session.commit()

        for seed in site_setting_seed:
            result = await session.exec(
                select(SiteSetting).where(SiteSetting.key == seed["key"], SiteSetting.lang == seed["lang"])
            )
            existing = result.first()
            if existing is None:
                session.add(SiteSetting(**seed))
                await session.commit()
            elif existing.value != seed["value"]:
                existing.value = seed["value"]
                session.add(existing)
                await session.commit()

        leftover_suffix = await session.exec(
            select(SiteSetting).where(SiteSetting.key == "site_title_suffix", SiteSetting.lang.is_(None))
        )
        for item in leftover_suffix.all():
            await session.delete(item)
        await session.commit()
