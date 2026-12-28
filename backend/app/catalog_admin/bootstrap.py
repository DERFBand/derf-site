"""Apply catalogue JSON files through the same upsert paths as the admin API."""

from __future__ import annotations

from datetime import datetime

from sqlmodel import select

from app.catalog_admin.schemas import (
    EventAdminWrite,
    MediaAdminWrite,
    PressAdminWrite,
    ReleaseAdminWrite,
    SiteLinkAdminWrite,
    SiteSettingAdminWrite,
    SongAdminWrite,
    TranslationFields,
)
from app.catalog_admin.service import (
    upsert_event,
    upsert_media,
    upsert_press,
    upsert_release,
    upsert_site_link,
    upsert_site_setting,
    upsert_song,
)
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
from app.crud import SONG_RECORDING_CREDITS, _normalize_event_seed
from app.db.columns import col
from app.db.session import AsyncSessionLocal
from app.models import MediaItem, PressItem, PressItemTranslation, SiteSetting


async def apply_catalog_bootstrap() -> None:
    """Load ``backend/catalog/*.json`` into the database via catalogue admin upserts."""
    constants = catalog_constants()

    for seed in catalog_releases_seed():
        await upsert_release(
            ReleaseAdminWrite(
                slug=seed["slug"],
                external_url=seed["external_url"],
                cover_url=seed["cover_url"],
                release_date=datetime.fromisoformat(seed["release_date"]),
                sort_order=seed["sort_order"],
                title=seed["title"],
                descriptions=seed["descriptions"],
                streaming_urls=constants["release_streaming_urls"].get(seed["slug"], {}),
            ),
        )

    for seed in catalog_songs_seed():
        recording_credit = SONG_RECORDING_CREDITS["en"] if seed.get("recording_credit") else None
        await upsert_song(
            SongAdminWrite(
                slug=seed["slug"],
                title=seed["title"],
                language=seed.get("language"),
                author=seed.get("author"),
                year_label=seed.get("year_label"),
                source_url=seed.get("source_url"),
                is_live=seed.get("is_live", False),
                sort_order=seed["sort_order"],
                image_url=seed.get("image_url"),
                duration=seed.get("duration"),
                recording_credit=recording_credit,
            ),
        )

    event_seed = [_normalize_event_seed(raw) for raw in catalog_events_seed()]
    for raw_seed in event_seed:
        translations = {
            lang: TranslationFields(
                title=fields.get("title"),
                description=fields.get("description"),
                venue=fields.get("venue"),
                city=fields.get("city"),
            )
            for lang, fields in raw_seed["translations"].items()
        }
        await upsert_event(
            EventAdminWrite(
                title=raw_seed["title"],
                venue=raw_seed["venue"],
                city=raw_seed["city"],
                start_at=datetime.fromisoformat(raw_seed["start_at"]),
                ticket_url=raw_seed.get("ticket_url"),
                source_url=raw_seed.get("source_url"),
                image_url=raw_seed.get("image_url"),
                translations=translations,
            ),
        )

    archive_press_urls = catalog_archive_press_urls()
    async with AsyncSessionLocal() as session:
        archive_rows = await session.exec(
            select(PressItem).where(
                (col(PressItem.kind) == "video_archive")
                | (col(PressItem.url).in_(archive_press_urls)),
            ),
        )
        for archive in archive_rows.all():
            translation_rows = await session.exec(
                select(PressItemTranslation).where(
                    PressItemTranslation.press_item_id == archive.id,
                ),
            )
            for translation in translation_rows.all():
                await session.delete(translation)
            await session.delete(archive)
        await session.commit()

    for seed in catalog_press_seed():
        translations = {
            lang: TranslationFields(title=title, description=None)
            for lang, title in seed["translations"].items()
        }
        await upsert_press(
            PressAdminWrite(
                url=seed["url"],
                kind=seed["kind"],
                source=seed["source"],
                published_at=datetime.fromisoformat(seed["published_at"]),
                image_url=seed.get("image_url"),
                translations=translations,
            ),
        )

    async with AsyncSessionLocal() as session:
        placeholder_rows = await session.exec(
            select(MediaItem).where(MediaItem.url == "/assets/logo-placeholder.svg"),
        )
        for placeholder in placeholder_rows.all():
            await session.delete(placeholder)
        await session.commit()

    for seed in catalog_media_seed():
        await upsert_media(
            MediaAdminWrite(
                media_type=seed["media_type"],
                source=seed["source"],
                source_id=seed.get("source_id"),
                url=seed["url"],
                thumbnail_url=seed.get("thumbnail_url"),
                title=seed["title"],
                alt_text=seed["alt_text"],
                caption=seed["caption"],
                lang=seed.get("lang"),
                is_featured=seed["is_featured"],
                captions=seed.get("captions") or {},
                titles=seed.get("titles") or {},
            ),
        )

    for seed in catalog_site_links_seed():
        await upsert_site_link(
            SiteLinkAdminWrite(
                key=seed["key"],
                label=seed["label"],
                url=seed["url"],
                sort_order=seed["sort_order"],
            ),
        )

    for seed in catalog_site_settings_seed():
        await upsert_site_setting(
            SiteSettingAdminWrite(key=seed["key"], lang=seed["lang"], value=seed["value"]),
        )

    async with AsyncSessionLocal() as session:
        leftover_suffix = await session.exec(
            select(SiteSetting).where(
                SiteSetting.key == "site_title_suffix", col(SiteSetting.lang).is_(None),
            ),
        )
        for item in leftover_suffix.all():
            await session.delete(item)
        await session.commit()
