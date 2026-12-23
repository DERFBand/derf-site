"""Unified catalogue create, read, update, and delete for administrators."""
from __future__ import annotations

from datetime import datetime
from typing import Any, Callable, Optional

from sqlalchemy.orm import selectinload
from sqlmodel import select

from app.catalog_admin.schemas import (
    EventAdminWrite,
    MediaAdminWrite,
    PressAdminWrite,
    ReleaseAdminRead,
    ReleaseAdminWrite,
    SiteLinkAdminRead,
    SiteLinkAdminWrite,
    SiteSettingAdminRead,
    SiteSettingAdminWrite,
    SongAdminWrite,
    TranslationFields,
    parse_admin_write,
)
from app.crud import (
    CATALOG_LANGS,
    RELEASE_PLAYBACK_URLS,
    RELEASE_STREAMING_URLS,
    STREAMING_SERVICES,
    _event_day_bounds,
    _normalize_event_seed,
    _song_duration,
    _song_playback_url,
    _store_release_streaming_links,
    _sync_photo_album_translations,
)
from app.media_albums import photo_album_key
from app.db.session import AsyncSessionLocal
from app.models import (
    Event,
    EventTranslation,
    MediaItem,
    MediaItemTranslation,
    PressItem,
    PressItemTranslation,
    Release,
    ReleaseTranslation,
    SiteLink,
    SiteSetting,
    Song,
)
from app.song_lyrics import PUBLISHED_SONG_LYRICS

CATALOG_RESOURCES: tuple[str, ...] = (
    "events",
    "songs",
    "releases",
    "press",
    "media",
    "site-links",
    "site-settings",
)

SONG_RECORDING_CREDIT_FLAG = "recording_credit"


async def _apply_event_translations(session, event: Event, translations: dict[str, TranslationFields]) -> None:
    for lang, fields in translations.items():
        tr_result = await session.exec(
            select(EventTranslation).where(
                EventTranslation.event_id == event.id,
                EventTranslation.lang == lang,
            )
        )
        translation = tr_result.first()
        if not translation:
            translation = EventTranslation(event_id=event.id, lang=lang)
        translation.title = fields.title
        translation.description = fields.description
        translation.city = fields.city
        translation.venue = fields.venue
        session.add(translation)


def _event_admin_dict(event: Event) -> dict[str, Any]:
    translations = {
        tr.lang: TranslationFields(
            title=tr.title,
            description=tr.description,
            venue=tr.venue,
            city=tr.city,
        )
        for tr in event.translations
    }
    return EventAdminWrite(
        title=event.title,
        venue=event.venue,
        city=event.city,
        start_at=event.start_at,
        ticket_url=event.ticket_url,
        source_url=event.source_url,
        is_cancelled=event.is_cancelled,
        image_url=event.image_url,
        translations=translations,
    ).dict() | {"id": event.id}


async def upsert_event(payload: EventAdminWrite, event_id: Optional[int] = None) -> dict[str, Any]:
    async with AsyncSessionLocal() as session:
        event: Event | None = None
        if event_id is not None:
            event = await session.get(Event, event_id)
        if event is None:
            start_at = payload.start_at
            day_start, day_end = _event_day_bounds(start_at)
            result = await session.exec(
                select(Event)
                .where(Event.start_at >= day_start, Event.start_at < day_end)
                .order_by(Event.id.asc())
            )
            same_day = list(result.all())
            for duplicate in same_day[1:]:
                translation_rows = await session.exec(
                    select(EventTranslation).where(EventTranslation.event_id == duplicate.id)
                )
                for translation in translation_rows.all():
                    await session.delete(translation)
                await session.delete(duplicate)
            if same_day[1:]:
                await session.commit()
                same_day = same_day[:1]
            event = same_day[0] if same_day else None
            if event is None and payload.source_url:
                day_start, day_end = _event_day_bounds(payload.start_at)
                same_day_url = list(
                    (
                        await session.exec(
                            select(Event)
                            .where(
                                Event.source_url == payload.source_url,
                                Event.start_at >= day_start,
                                Event.start_at < day_end,
                            )
                            .order_by(Event.id.asc())
                        )
                    ).all()
                )
                if same_day_url:
                    event = same_day_url[0]
                else:
                    source_matches = list(
                        (
                            await session.exec(
                                select(Event)
                                .where(Event.source_url == payload.source_url)
                                .order_by(Event.id.asc())
                            )
                        ).all()
                    )
                    if len(source_matches) == 1 and source_matches[0].title == payload.title:
                        event = source_matches[0]
        if event is None:
            event = Event(
                title=payload.title,
                venue=payload.venue,
                city=payload.city,
                start_at=payload.start_at,
                ticket_url=payload.ticket_url,
                source_url=payload.source_url,
                image_url=payload.image_url,
                is_cancelled=payload.is_cancelled,
            )
            session.add(event)
            await session.commit()
            await session.refresh(event)
        else:
            event.title = payload.title
            event.venue = payload.venue
            event.city = payload.city
            event.start_at = payload.start_at
            event.ticket_url = payload.ticket_url
            event.source_url = payload.source_url
            event.image_url = payload.image_url
            if event_id is not None:
                event.is_cancelled = payload.is_cancelled
            session.add(event)
            await session.commit()
        translations = payload.translations or {
            "en": TranslationFields(title=payload.title, venue=payload.venue, city=payload.city)
        }
        await _apply_event_translations(session, event, translations)
        await session.commit()
        result = await session.exec(
            select(Event).options(selectinload(Event.translations)).where(Event.id == event.id)
        )
        return _event_admin_dict(result.one())


async def delete_event(event_id: int) -> bool:
    async with AsyncSessionLocal() as session:
        event = await session.get(Event, event_id)
        if event is None:
            return False
        translations = await session.exec(select(EventTranslation).where(EventTranslation.event_id == event_id))
        for row in translations.all():
            await session.delete(row)
        await session.delete(event)
        await session.commit()
        return True


async def list_events_admin() -> list[dict[str, Any]]:
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(Event).options(selectinload(Event.translations)).order_by(Event.start_at.asc()))
        return [_event_admin_dict(event) for event in result.all()]


async def get_event_admin(event_id: int) -> Optional[dict[str, Any]]:
    async with AsyncSessionLocal() as session:
        result = await session.exec(
            select(Event).options(selectinload(Event.translations)).where(Event.id == event_id)
        )
        event = result.first()
        return _event_admin_dict(event) if event else None


def _song_admin_dict(song: Song) -> dict[str, Any]:
    return SongAdminWrite(
        slug=song.slug,
        title=song.title,
        language=song.language,
        author=song.author,
        year_label=song.year_label,
        source_url=song.source_url,
        lyrics=song.lyrics,
        playback_url=song.playback_url,
        duration=song.duration,
        recording_credit=song.recording_credit,
        is_live=song.is_live,
        sort_order=song.sort_order,
        image_url=song.image_url,
    ).dict() | {"id": song.id}


async def upsert_song(payload: SongAdminWrite, song_id: Optional[int] = None) -> dict[str, Any]:
    async with AsyncSessionLocal() as session:
        song: Song | None = None
        if song_id is not None:
            song = await session.get(Song, song_id)
        if song is None:
            result = await session.exec(select(Song).where(Song.slug == payload.slug))
            song = result.first()
        if song is None:
            song = Song(slug=payload.slug, title=payload.title)
        song.title = payload.title
        song.slug = payload.slug
        song.language = payload.language
        song.author = payload.author
        song.year_label = payload.year_label
        song.source_url = payload.source_url
        song.lyrics = payload.lyrics if payload.lyrics is not None else PUBLISHED_SONG_LYRICS.get(payload.slug)
        playback_seed = {"slug": payload.slug, "image_url": payload.image_url}
        song.playback_url = payload.playback_url or _song_playback_url(playback_seed)
        song.duration = payload.duration or _song_duration(playback_seed)
        song.recording_credit = payload.recording_credit
        song.is_live = payload.is_live
        song.sort_order = payload.sort_order
        song.image_url = payload.image_url
        session.add(song)
        await session.commit()
        await session.refresh(song)
        return _song_admin_dict(song)


async def delete_song(song_id: int) -> bool:
    async with AsyncSessionLocal() as session:
        song = await session.get(Song, song_id)
        if song is None:
            return False
        await session.delete(song)
        await session.commit()
        return True


async def list_songs_admin() -> list[dict[str, Any]]:
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(Song).order_by(Song.sort_order.asc(), Song.id.asc()))
        return [_song_admin_dict(song) for song in result.all()]


async def get_song_admin(song_id: int) -> Optional[dict[str, Any]]:
    async with AsyncSessionLocal() as session:
        song = await session.get(Song, song_id)
        return _song_admin_dict(song) if song else None


async def upsert_release(payload: ReleaseAdminWrite, release_id: Optional[int] = None) -> dict[str, Any]:
    async with AsyncSessionLocal() as session:
        release: Release | None = None
        if release_id is not None:
            release = await session.get(Release, release_id)
        if release is None:
            result = await session.exec(select(Release).where(Release.slug == payload.slug))
            release = result.first()
        if release is None:
            release = Release(slug=payload.slug)
            session.add(release)
            await session.commit()
            await session.refresh(release)
        release.external_url = payload.external_url
        release.playback_url = payload.playback_url or RELEASE_PLAYBACK_URLS.get(payload.slug)
        release.cover_url = payload.cover_url
        release.release_date = payload.release_date
        release.sort_order = payload.sort_order
        session.add(release)
        await session.commit()
        urls = payload.streaming_urls or RELEASE_STREAMING_URLS.get(payload.slug, {})
        await _store_release_streaming_links(session, release, urls)
        await session.commit()
        translation_langs = (
            list(CATALOG_LANGS)
            if set(CATALOG_LANGS) <= set(payload.descriptions.keys())
            else list(payload.descriptions.keys())
        )
        for lang in translation_langs:
            tr_result = await session.exec(
                select(ReleaseTranslation).where(
                    ReleaseTranslation.release_id == release.id,
                    ReleaseTranslation.lang == lang,
                )
            )
            translation = tr_result.first()
            if not translation:
                translation = ReleaseTranslation(release_id=release.id, lang=lang)
            translation.title = payload.title
            translation.description = payload.descriptions.get(lang)
            session.add(translation)
        await session.commit()
        await session.refresh(release)
        return ReleaseAdminRead(id=release.id, **payload.dict()).dict()


async def delete_release(release_id: int) -> bool:
    async with AsyncSessionLocal() as session:
        release = await session.get(Release, release_id)
        if release is None:
            return False
        translations = await session.exec(
            select(ReleaseTranslation).where(ReleaseTranslation.release_id == release_id)
        )
        for row in translations.all():
            await session.delete(row)
        await session.delete(release)
        await session.commit()
        return True


async def list_releases_admin() -> list[dict[str, Any]]:
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(Release).options(selectinload(Release.translations)))
        items = []
        for release in result.all():
            descriptions = {tr.lang: tr.description or "" for tr in release.translations}
            items.append(
                ReleaseAdminRead(
                    id=release.id,
                    slug=release.slug,
                    external_url=release.external_url,
                    playback_url=release.playback_url,
                    cover_url=release.cover_url,
                    release_date=release.release_date,
                    sort_order=release.sort_order,
                    title=release.translations[0].title if release.translations else release.slug,
                    descriptions=descriptions,
                    streaming_urls={},
                ).dict()
            )
        return items


async def get_release_admin(release_id: int) -> Optional[dict[str, Any]]:
    items = await list_releases_admin()
    return next((item for item in items if item["id"] == release_id), None)


async def _sync_media_translations(session, item: MediaItem, payload: MediaAdminWrite) -> None:
    for lang, caption in payload.captions.items():
        tr_result = await session.exec(
            select(MediaItemTranslation).where(
                MediaItemTranslation.media_item_id == item.id,
                MediaItemTranslation.lang == lang,
            )
        )
        translation = tr_result.first() or MediaItemTranslation(media_item_id=item.id, lang=lang)
        translation.caption = caption
        if payload.titles.get(lang):
            translation.title = payload.titles[lang]
        session.add(translation)
    for lang, title in payload.titles.items():
        if lang in payload.captions:
            continue
        tr_result = await session.exec(
            select(MediaItemTranslation).where(
                MediaItemTranslation.media_item_id == item.id,
                MediaItemTranslation.lang == lang,
            )
        )
        translation = tr_result.first() or MediaItemTranslation(media_item_id=item.id, lang=lang)
        translation.title = title
        session.add(translation)


def _media_admin_dict(item: MediaItem, payload_extra: Optional[MediaAdminWrite] = None) -> dict[str, Any]:
    captions: dict[str, str] = {}
    titles: dict[str, str] = {}
    if payload_extra:
        captions = payload_extra.captions
        titles = payload_extra.titles
    return MediaAdminWrite(
        media_type=item.media_type,
        source=item.source,
        source_id=item.source_id,
        url=item.url,
        thumbnail_url=item.thumbnail_url,
        title=item.title,
        alt_text=item.alt_text,
        caption=item.caption,
        lang=item.lang,
        is_featured=item.is_featured,
        captions=captions,
        titles=titles,
    ).dict() | {"id": item.id, "uploaded_at": item.uploaded_at}


async def upsert_media(payload: MediaAdminWrite, media_id: Optional[int] = None) -> dict[str, Any]:
    async with AsyncSessionLocal() as session:
        item: MediaItem | None = None
        if media_id is not None:
            item = await session.get(MediaItem, media_id)
        if item is None:
            result = await session.exec(select(MediaItem).where(MediaItem.url == payload.url))
            item = result.first()
        if item is None:
            item = MediaItem(
                media_type=payload.media_type,
                source=payload.source,
                source_id=payload.source_id,
                url=payload.url,
                thumbnail_url=payload.thumbnail_url,
                title=payload.title,
                alt_text=payload.alt_text,
                caption=payload.caption,
                lang=payload.lang,
                is_featured=payload.is_featured,
            )
            session.add(item)
            await session.flush()
        else:
            item.media_type = payload.media_type
            item.source = payload.source
            item.source_id = payload.source_id
            item.thumbnail_url = payload.thumbnail_url
            item.title = payload.title
            item.alt_text = payload.alt_text
            item.caption = payload.caption
            item.lang = payload.lang
            item.is_featured = payload.is_featured
            session.add(item)
            await session.flush()
        if payload.is_featured:
            featured = await session.exec(select(MediaItem).where(MediaItem.is_featured.is_(True)))
            for other in featured.all():
                if other.id != item.id:
                    other.is_featured = False
                    session.add(other)
        album_seed = (
            photo_album_key(payload.title or "")
            if item.media_type == "photo" and payload.lang is None
            else None
        )
        if album_seed is None:
            await _sync_media_translations(session, item, payload)
        if album_seed is not None:
            await _sync_photo_album_translations(session, item, payload.title or "")
        await session.commit()
        await session.refresh(item)
        return _media_admin_dict(item, payload)


async def delete_media(media_id: int) -> bool:
    async with AsyncSessionLocal() as session:
        item = await session.get(MediaItem, media_id)
        if item is None:
            return False
        translations = await session.exec(
            select(MediaItemTranslation).where(MediaItemTranslation.media_item_id == media_id)
        )
        for row in translations.all():
            await session.delete(row)
        await session.delete(item)
        await session.commit()
        return True


async def list_media_admin() -> list[dict[str, Any]]:
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(MediaItem).order_by(MediaItem.id.asc()))
        return [_media_admin_dict(item) for item in result.all()]


async def get_media_admin(media_id: int) -> Optional[dict[str, Any]]:
    async with AsyncSessionLocal() as session:
        item = await session.get(MediaItem, media_id)
        return _media_admin_dict(item) if item else None


def _press_admin_dict(item: PressItem) -> dict[str, Any]:
    translations = {
        tr.lang: TranslationFields(title=tr.title, description=tr.description)
        for tr in item.translations
    }
    return PressAdminWrite(
        url=item.url,
        kind=item.kind,
        source=item.source,
        published_at=item.published_at,
        image_url=item.image_url,
        translations=translations,
    ).dict() | {"id": item.id}


async def upsert_press(payload: PressAdminWrite, press_id: Optional[int] = None) -> dict[str, Any]:
    async with AsyncSessionLocal() as session:
        item: PressItem | None = None
        if press_id is not None:
            item = await session.get(PressItem, press_id)
        if item is None:
            result = await session.exec(select(PressItem).where(PressItem.url == payload.url))
            item = result.first()
        ru_fields = payload.translations.get("ru")
        en_fields = payload.translations.get("en", TranslationFields())
        original_title = (ru_fields.title if ru_fields and ru_fields.title else None) or en_fields.title
        if item is None:
            item = PressItem(
                url=payload.url,
                title=original_title,
                kind=payload.kind,
                source=payload.source,
                published_at=payload.published_at,
                image_url=payload.image_url,
            )
            session.add(item)
            await session.commit()
            await session.refresh(item)
        else:
            item.title = original_title
            item.kind = payload.kind
            item.source = payload.source
            item.published_at = payload.published_at
            item.image_url = payload.image_url
            session.add(item)
            await session.commit()
        for lang, fields in payload.translations.items():
            tr_result = await session.exec(
                select(PressItemTranslation).where(
                    PressItemTranslation.press_item_id == item.id,
                    PressItemTranslation.lang == lang,
                )
            )
            translation = tr_result.first() or PressItemTranslation(press_item_id=item.id, lang=lang)
            translation.title = fields.title
            translation.description = fields.description
            session.add(translation)
        await session.commit()
        result = await session.exec(
            select(PressItem).options(selectinload(PressItem.translations)).where(PressItem.id == item.id)
        )
        return _press_admin_dict(result.one())


async def delete_press(press_id: int) -> bool:
    async with AsyncSessionLocal() as session:
        item = await session.get(PressItem, press_id)
        if item is None:
            return False
        translations = await session.exec(
            select(PressItemTranslation).where(PressItemTranslation.press_item_id == press_id)
        )
        for row in translations.all():
            await session.delete(row)
        await session.delete(item)
        await session.commit()
        return True


async def list_press_admin() -> list[dict[str, Any]]:
    async with AsyncSessionLocal() as session:
        result = await session.exec(
            select(PressItem).options(selectinload(PressItem.translations)).order_by(PressItem.id.asc())
        )
        return [_press_admin_dict(item) for item in result.all()]


async def get_press_admin(press_id: int) -> Optional[dict[str, Any]]:
    async with AsyncSessionLocal() as session:
        result = await session.exec(
            select(PressItem).options(selectinload(PressItem.translations)).where(PressItem.id == press_id)
        )
        item = result.first()
        return _press_admin_dict(item) if item else None


async def upsert_site_link(payload: SiteLinkAdminWrite, link_id: Optional[int] = None) -> dict[str, Any]:
    async with AsyncSessionLocal() as session:
        item: SiteLink | None = None
        if link_id is not None:
            item = await session.get(SiteLink, link_id)
        if item is None:
            result = await session.exec(select(SiteLink).where(SiteLink.key == payload.key))
            item = result.first()
        if item is None:
            item = SiteLink(**payload.dict())
        else:
            for field, value in payload.dict().items():
                setattr(item, field, value)
        session.add(item)
        await session.commit()
        await session.refresh(item)
        return SiteLinkAdminRead(id=item.id, **payload.dict()).dict()


async def delete_site_link(link_id: int) -> bool:
    async with AsyncSessionLocal() as session:
        item = await session.get(SiteLink, link_id)
        if item is None:
            return False
        await session.delete(item)
        await session.commit()
        return True


async def list_site_links_admin() -> list[dict[str, Any]]:
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(SiteLink).order_by(SiteLink.sort_order.asc(), SiteLink.id.asc()))
        return [SiteLinkAdminRead(id=item.id, key=item.key, label=item.label, url=item.url, sort_order=item.sort_order, is_active=item.is_active).dict() for item in result.all()]


async def get_site_link_admin(link_id: int) -> Optional[dict[str, Any]]:
    async with AsyncSessionLocal() as session:
        item = await session.get(SiteLink, link_id)
        if item is None:
            return None
        return SiteLinkAdminRead(
            id=item.id,
            key=item.key,
            label=item.label,
            url=item.url,
            sort_order=item.sort_order,
            is_active=item.is_active,
        ).dict()


async def upsert_site_setting(payload: SiteSettingAdminWrite, setting_id: Optional[int] = None) -> dict[str, Any]:
    async with AsyncSessionLocal() as session:
        item: SiteSetting | None = None
        if setting_id is not None:
            item = await session.get(SiteSetting, setting_id)
        if item is None:
            result = await session.exec(
                select(SiteSetting).where(SiteSetting.key == payload.key, SiteSetting.lang == payload.lang)
            )
            item = result.first()
        if item is None:
            item = SiteSetting(**payload.dict())
        else:
            for field, value in payload.dict().items():
                setattr(item, field, value)
        session.add(item)
        await session.commit()
        await session.refresh(item)
        return SiteSettingAdminRead(id=item.id, **payload.dict()).dict()


async def delete_site_setting(setting_id: int) -> bool:
    async with AsyncSessionLocal() as session:
        item = await session.get(SiteSetting, setting_id)
        if item is None:
            return False
        await session.delete(item)
        await session.commit()
        return True


async def list_site_settings_admin() -> list[dict[str, Any]]:
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(SiteSetting).order_by(SiteSetting.key.asc(), SiteSetting.lang.asc()))
        return [
            SiteSettingAdminRead(
                id=item.id,
                key=item.key,
                lang=item.lang,
                value=item.value,
                is_active=item.is_active,
            ).dict()
            for item in result.all()
        ]


async def get_site_setting_admin(setting_id: int) -> Optional[dict[str, Any]]:
    async with AsyncSessionLocal() as session:
        item = await session.get(SiteSetting, setting_id)
        if item is None:
            return None
        return SiteSettingAdminRead(
            id=item.id,
            key=item.key,
            lang=item.lang,
            value=item.value,
            is_active=item.is_active,
        ).dict()


_LISTERS: dict[str, Callable[[], Any]] = {
    "events": list_events_admin,
    "songs": list_songs_admin,
    "releases": list_releases_admin,
    "press": list_press_admin,
    "media": list_media_admin,
    "site-links": list_site_links_admin,
    "site-settings": list_site_settings_admin,
}

_GETTERS: dict[str, Callable[[int], Any]] = {
    "events": get_event_admin,
    "songs": get_song_admin,
    "releases": get_release_admin,
    "press": get_press_admin,
    "media": get_media_admin,
    "site-links": get_site_link_admin,
    "site-settings": get_site_setting_admin,
}

_DELETERS: dict[str, Callable[[int], Any]] = {
    "events": delete_event,
    "songs": delete_song,
    "releases": delete_release,
    "press": delete_press,
    "media": delete_media,
    "site-links": delete_site_link,
    "site-settings": delete_site_setting,
}


async def admin_list(resource: str) -> list[dict[str, Any]]:
    lister = _LISTERS.get(resource)
    if lister is None:
        raise KeyError(resource)
    return await lister()


async def admin_get(resource: str, item_id: int) -> Optional[dict[str, Any]]:
    getter = _GETTERS.get(resource)
    if getter is None:
        raise KeyError(resource)
    return await getter(item_id)


async def admin_create(resource: str, payload: dict[str, Any]) -> dict[str, Any]:
    data = parse_admin_write(resource, payload)
    if resource == "events":
        return await upsert_event(data)  # type: ignore[arg-type]
    if resource == "songs":
        return await upsert_song(data)  # type: ignore[arg-type]
    if resource == "releases":
        return await upsert_release(data)  # type: ignore[arg-type]
    if resource == "press":
        return await upsert_press(data)  # type: ignore[arg-type]
    if resource == "media":
        return await upsert_media(data)  # type: ignore[arg-type]
    if resource == "site-links":
        return await upsert_site_link(data)  # type: ignore[arg-type]
    if resource == "site-settings":
        return await upsert_site_setting(data)  # type: ignore[arg-type]
    raise KeyError(resource)


async def admin_update(resource: str, item_id: int, payload: dict[str, Any]) -> Optional[dict[str, Any]]:
    existing = await admin_get(resource, item_id)
    if existing is None:
        return None
    merged = {**existing, **payload}
    merged.pop("id", None)
    merged.pop("uploaded_at", None)
    data = parse_admin_write(resource, merged)
    if resource == "events":
        return await upsert_event(data, event_id=item_id)  # type: ignore[arg-type]
    if resource == "songs":
        return await upsert_song(data, song_id=item_id)  # type: ignore[arg-type]
    if resource == "releases":
        return await upsert_release(data, release_id=item_id)  # type: ignore[arg-type]
    if resource == "press":
        return await upsert_press(data, press_id=item_id)  # type: ignore[arg-type]
    if resource == "media":
        return await upsert_media(data, media_id=item_id)  # type: ignore[arg-type]
    if resource == "site-links":
        return await upsert_site_link(data, link_id=item_id)  # type: ignore[arg-type]
    if resource == "site-settings":
        return await upsert_site_setting(data, setting_id=item_id)  # type: ignore[arg-type]
    raise KeyError(resource)


async def admin_delete(resource: str, item_id: int) -> bool:
    deleter = _DELETERS.get(resource)
    if deleter is None:
        raise KeyError(resource)
    return await deleter(item_id)