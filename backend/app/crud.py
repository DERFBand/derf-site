from __future__ import annotations

from datetime import datetime
from typing import Iterable, List, Optional

from sqlalchemy.orm import selectinload
from sqlmodel import select

from app.db.session import AsyncSessionLocal
from app.models import (
    Event,
    EventTranslation,
    MediaItem,
    PressItem,
    PressItemTranslation,
    Release,
    ReleaseTranslation,
    SiteLink,
    SiteSetting,
    User,
)
from app.core.security import get_password_hash


CATALOG_LANGS = ("de", "en", "ru", "fr")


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
            .options(selectinload(Release.translations))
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
                    "cover_url": release.cover_url,
                    "release_date": release.release_date.isoformat() if release.release_date else None,
                    "sort_order": release.sort_order,
                    "title": getattr(translation, "title", None),
                    "description": getattr(translation, "description", None),
                }
            )
        return items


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

        translation = EventTranslation(event_id=event.id, lang=lang, title=title, description=description)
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
                city = getattr(translation, "city", None)
                description = getattr(translation, "description", None)
            else:
                title = getattr(translation, "title", None) or event.title
                city = getattr(translation, "city", None) or event.city
                description = getattr(translation, "description", None)
            items.append(
                {
                    "id": event.id,
                    "title": title,
                    "venue": event.venue,
                    "city": city,
                    "start_at": event.start_at.isoformat() if event.start_at else None,
                    "ticket_url": event.ticket_url,
                    "source_url": event.source_url,
                    "is_cancelled": event.is_cancelled,
                    "description": description,
                }
            )
        return items


async def save_media_item(item: MediaItem) -> MediaItem:
    async with AsyncSessionLocal() as session:
        session.add(item)
        await session.commit()
        await session.refresh(item)
        return item


async def list_media(media_type: Optional[str] = None, featured_only: bool = False, lang: Optional[str] = None) -> List[dict]:
    async with AsyncSessionLocal() as session:
        stmt = select(MediaItem).order_by(MediaItem.is_featured.desc(), MediaItem.uploaded_at.desc())
        if media_type:
            stmt = stmt.where(MediaItem.media_type == media_type)
        if featured_only:
            stmt = stmt.where(MediaItem.is_featured.is_(True))
        catalog_lang = normalize_catalog_lang(lang)
        if catalog_lang:
            stmt = stmt.where((MediaItem.lang == catalog_lang) | (MediaItem.lang.is_(None)))
        result = await session.exec(stmt)
        return [
            {
                "id": item.id,
                "media_type": item.media_type,
                "source": item.source,
                "source_id": item.source_id,
                "url": item.url,
                "thumbnail_url": item.thumbnail_url,
                "title": item.title,
                "alt_text": item.alt_text,
                "caption": item.caption,
                "lang": item.lang,
                "is_featured": item.is_featured,
                "uploaded_at": item.uploaded_at.isoformat() if item.uploaded_at else None,
            }
            for item in result.all()
        ]


async def list_site_links() -> List[dict]:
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
                "label": item.label,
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
                }
            )
        return items


CITY_BY_LANG = {
    "en": "Saint Petersburg",
    "ru": "Санкт-Петербург",
    "de": "Sankt Petersburg",
    "fr": "Saint-Pétersbourg",
}

EVENT_TITLE_BY_LANG = {
    "D.E.R.F. in Money Honey: Jam Fest": {
        "en": "D.E.R.F. in Money Honey: Jam Fest",
        "ru": "D.E.R.F. в Money Honey: Jam Fest",
        "de": "D.E.R.F. im Money Honey: Jam Fest",
        "fr": "D.E.R.F. au Money Honey : Jam Fest",
    },
    "D.E.R.F. at Underground Rock Spb": {
        "en": "D.E.R.F. at Underground Rock Spb",
        "ru": "D.E.R.F. на Underground Rock Spb",
        "de": "D.E.R.F. bei Underground Rock Spb",
        "fr": "D.E.R.F. à Underground Rock Spb",
    },
    "D.E.R.F. at Underground Metal Fest IV": {
        "en": "D.E.R.F. at Underground Metal Fest IV",
        "ru": "D.E.R.F. на Underground Metal Fest IV",
        "de": "D.E.R.F. beim Underground Metal Fest IV",
        "fr": "D.E.R.F. à Underground Metal Fest IV",
    },
    "D.E.R.F. in MoneyHoney: JamFest": {
        "en": "D.E.R.F. in MoneyHoney: JamFest",
        "ru": "D.E.R.F. в MoneyHoney: JamFest",
        "de": "D.E.R.F. im MoneyHoney: JamFest",
        "fr": "D.E.R.F. au MoneyHoney : JamFest",
    },
    "D.E.R.F. in Ionoteka: Underground Metal": {
        "en": "D.E.R.F. in Ionoteka: Underground Metal",
        "ru": "D.E.R.F. в Ионотеке: Underground Metal",
        "de": "D.E.R.F. in der Ionoteka: Underground Metal",
        "fr": "D.E.R.F. à Ionoteka : Underground Metal",
    },
    "D.E.R.F. in Money Honey": {
        "en": "D.E.R.F. in Money Honey",
        "ru": "D.E.R.F. в Money Honey",
        "de": "D.E.R.F. im Money Honey",
        "fr": "D.E.R.F. au Money Honey",
    },
    "Concert by D.E.R.F. at GarazhSaray": {
        "en": "Concert by D.E.R.F. at GarazhSaray",
        "ru": "Концерт D.E.R.F. в GarazhSaray",
        "de": "Konzert von D.E.R.F. im GarazhSaray",
        "fr": "Concert de D.E.R.F. au GarazhSaray",
    },
    "Concert by D.E.R.F. at Fish Fabrique": {
        "en": "Concert by D.E.R.F. at Fish Fabrique",
        "ru": "Концерт D.E.R.F. в Fish Fabrique",
        "de": "Konzert von D.E.R.F. in der Fish Fabrique",
        "fr": "Concert de D.E.R.F. à Fish Fabrique",
    },
    "D.E.R.F. at JamFest in Money Honey": {
        "en": "D.E.R.F. at JamFest in Money Honey",
        "ru": "D.E.R.F. на JamFest в Money Honey",
        "de": "D.E.R.F. beim JamFest im Money Honey",
        "fr": "D.E.R.F. au JamFest à Money Honey",
    },
    "Concert by D.E.R.F. in Saint Petersburg": {
        "en": "Concert by D.E.R.F. in Saint Petersburg",
        "ru": "Концерт D.E.R.F. в Санкт-Петербурге",
        "de": "Konzert von D.E.R.F. in Sankt Petersburg",
        "fr": "Concert de D.E.R.F. à Saint-Pétersbourg",
    },
    "Concert by D.E.R.F.": {
        "en": "Concert by D.E.R.F.",
        "ru": "Концерт D.E.R.F.",
        "de": "Konzert von D.E.R.F.",
        "fr": "Concert de D.E.R.F.",
    },
}


def _city_translations(title: str) -> dict:
    titles = EVENT_TITLE_BY_LANG.get(title) or {lang: title for lang in CATALOG_LANGS}
    return {
        lang: {"title": titles.get(lang) or title, "city": CITY_BY_LANG[lang]}
        for lang in CATALOG_LANGS
    }


def _normalize_event_seed(seed) -> dict:
    """Return one event seed as a record with per-language translations.

    Historical rows stay (title, venue, city, start_at) tuples. Newer rows are
    dicts so they can carry a ticket link and a city in each language.
    """
    if isinstance(seed, dict):
        translations = seed.get("translations") or _city_translations(seed["title"])
        filled = {}
        for lang in CATALOG_LANGS:
            fields = dict(translations.get(lang) or {})
            fields.setdefault("title", seed["title"])
            fields.setdefault("city", CITY_BY_LANG[lang])
            filled[lang] = fields
        return {**seed, "translations": filled}
    title, venue, city, start_at = seed
    return {
        "title": title,
        "venue": venue,
        "city": city,
        "start_at": start_at,
        "translations": _city_translations(title),
    }


async def seed_default_content() -> None:
    release_seed = [
        {
            "slug": "UXd3W",
            "external_url": "https://band.link/UXd3W",
            "title": None,
            "description": None,
            "sort_order": 0,
        },
        {
            "slug": "SJMpv",
            "external_url": "https://band.link/SJMpv",
            "title": "D.E.R.F. -- Hideout",
            "description": None,
            "sort_order": 1,
        },
    ]
    event_seed = [
        ("D.E.R.F. in Money Honey: Jam Fest", "Money Honey", "Saint Petersburg", "2026-01-25T20:00:00"),
        ("D.E.R.F. at Underground Rock Spb", "Underground Rock SPB", "Saint Petersburg", "2026-01-03T18:00:00"),
        ("D.E.R.F. at Underground Metal Fest IV", "Underground Metal Fest IV", "Saint Petersburg", "2025-12-04T18:30:00"),
        ("D.E.R.F. in MoneyHoney: JamFest", "MoneyHoney", "Saint Petersburg", "2025-10-26T20:20:00"),
        ("D.E.R.F. in Ionoteka: Underground Metal", "Ionoteka", "Saint Petersburg", "2025-10-01T18:00:00"),
        ("D.E.R.F. in Money Honey", "Money Honey", "Saint Petersburg", "2025-08-24T20:20:00"),
        ("Concert by D.E.R.F. at GarazhSaray", "GarazhSaray", "Saint Petersburg", "2025-07-13T19:00:00"),
        ("D.E.R.F. in Money Honey", "Money Honey", "Saint Petersburg", "2024-12-15T19:30:00"),
        ("Concert by D.E.R.F. at Fish Fabrique", "Fish Fabrique", "Saint Petersburg", "2024-11-17T19:00:00"),
        ("D.E.R.F. at JamFest in Money Honey", "Money Honey", "Saint Petersburg", "2024-10-27T19:00:00"),
        ("Concert by D.E.R.F. in Saint Petersburg", "Saint Petersburg", "Saint Petersburg", "2024-05-25T19:00:00"),
        ("Concert by D.E.R.F.", "Saint Petersburg", "Saint Petersburg", "2024-02-01T19:00:00"),
        {
            "title": "D.E.R.F. at Свежесть Фест, day 1",
            "venue": "Fish Fabrique Craft & Music Bar",
            "city": "Saint Petersburg",
            "start_at": "2026-12-19T19:00:00",
            "ticket_url": "https://vk.cc/d0pF1t",
            "translations": {
                "en": {
                    "title": "D.E.R.F. at Свежесть Фест, day 1",
                    "city": "Saint Petersburg",
                    "description": (
                        "D.E.R.F. play day 1 of Свежесть Фест at Fish Fabrique Craft & Music Bar, "
                        "Pushkinskaya 10Zh. The entrance is through the arch at Ligovsky 53. "
                        "Line-up: Алексей Добров — guitar, vocals, songs; "
                        "Андрей Филиппов — bass, vocals, songs; "
                        "Стас Назаров — drums, backing vocals."
                    ),
                },
                "ru": {
                    "title": "D.E.R.F. на «Свежесть Фест», день 1",
                    "city": "Санкт-Петербург",
                    "description": (
                        "D.E.R.F. играют в первый день фестиваля «Свежесть Фест» "
                        "в Fish Fabrique Craft & Music Bar, Пушкинская, 10Ж. "
                        "Вход — через арку на Лиговском проспекте, 53. "
                        "Состав: Алексей Добров — гитара, вокал, песни; "
                        "Андрей Филиппов — бас, вокал, песни; "
                        "Стас Назаров — ударные, бэк-вокал."
                    ),
                },
                "de": {
                    "title": "D.E.R.F. beim Свежесть Фест, Tag 1",
                    "city": "Sankt Petersburg",
                    "description": (
                        "D.E.R.F. spielen am ersten Tag des Festivals Свежесть Фест "
                        "im Fish Fabrique Craft & Music Bar, Puschkinskaja 10Zh. "
                        "Der Eingang liegt im Torbogen am Ligowski-Prospekt 53. "
                        "Besetzung: Алексей Добров — Gitarre, Gesang, Songs; "
                        "Андрей Филиппов — Bass, Gesang, Songs; "
                        "Стас Назаров — Schlagzeug, Hintergrundgesang."
                    ),
                },
                "fr": {
                    "title": "D.E.R.F. au Свежесть Фест, jour 1",
                    "city": "Saint-Pétersbourg",
                    "description": (
                        "D.E.R.F. jouent le premier jour du festival Свежесть Фест "
                        "au Fish Fabrique Craft & Music Bar, Pouchkinskaïa 10Zh. "
                        "L'entrée se fait par l'arche du perspective Ligovski, 53. "
                        "Formation : Алексей Добров — guitare, chant, chansons ; "
                        "Андрей Филиппов — basse, chant, chansons ; "
                        "Стас Назаров — batterie, chœurs."
                    ),
                },
            },
        },
        {
            "title": "D.E.R.F. at Underground Metal Fest XII",
            "venue": "Ионотека",
            "city": "Saint Petersburg",
            "start_at": "2026-12-30T18:00:00",
            "translations": {
                "en": {
                    "title": "D.E.R.F. at Underground Metal Fest XII",
                    "city": "Saint Petersburg",
                    "description": (
                        "D.E.R.F. (heavy metal) play Underground Metal Fest XII at Ионотека "
                        "with синдром навязчивых грёз, Primal Dehumanisation, Strained to Break, "
                        "Karburator klub and Second Try. "
                        "Entry is 400 RUB for people subscribed to Underground Rock SPB."
                    ),
                },
                "ru": {
                    "title": "D.E.R.F. на Underground Metal Fest XII",
                    "city": "Санкт-Петербург",
                    "description": (
                        "D.E.R.F. (хэви-метал) играют на Underground Metal Fest XII в «Ионотеке» "
                        "вместе с группой «синдром навязчивых грёз», Primal Dehumanisation, "
                        "Strained to Break, Karburator klub и Second Try. "
                        "Вход — 400 рублей для подписчиков Underground Rock SPB."
                    ),
                },
                "de": {
                    "title": "D.E.R.F. beim Underground Metal Fest XII",
                    "city": "Sankt Petersburg",
                    "description": (
                        "D.E.R.F. (Heavy Metal) spielen beim Underground Metal Fest XII in der Ионотека "
                        "mit синдром навязчивых грёз, Primal Dehumanisation, Strained to Break, "
                        "Karburator klub und Second Try. "
                        "Der Eintritt beträgt 400 Rubel für Abonnenten von Underground Rock SPB."
                    ),
                },
                "fr": {
                    "title": "D.E.R.F. à Underground Metal Fest XII",
                    "city": "Saint-Pétersbourg",
                    "description": (
                        "D.E.R.F. (heavy metal) jouent à Underground Metal Fest XII à Ионотека "
                        "avec синдром навязчивых грёз, Primal Dehumanisation, Strained to Break, "
                        "Karburator klub et Second Try. "
                        "L'entrée est de 400 roubles pour les abonnés d'Underground Rock SPB."
                    ),
                },
            },
        },
    ]
    press_seed = [
        {
            "url": "https://vk.com/@derfmusic-teksty-pesen-derf",
            "kind": "article",
            "source": "VK",
            "translations": {
                "ru": "Тексты песен D.E.R.F.",
                "en": "D.E.R.F. song lyrics",
                "de": "Songtexte von D.E.R.F.",
                "fr": "Paroles des chansons de D.E.R.F.",
            },
        },
        {
            "url": "https://vk.com/@derfmusic-o-zapisi-nastoyaschego-rokametala",
            "kind": "article",
            "source": "VK",
            "translations": {
                "ru": "О записи настоящего рокаметала",
                "en": "On recording real rock metal",
                "de": "Über die Aufnahme von echtem Rockmetal",
                "fr": "Sur l'enregistrement d'un vrai rock metal",
            },
        },
        {
            "url": "https://www.youtube.com/@D_E_R_F",
            "kind": "video_archive",
            "source": "YouTube",
            "translations": {
                "en": "YouTube channel",
                "ru": "Канал на YouTube",
                "de": "YouTube-Kanal",
                "fr": "Chaîne YouTube",
            },
        },
        {
            "url": "https://vkvideo.ru/@derfmusic/all",
            "kind": "video_archive",
            "source": "VK Video",
            "translations": {
                "en": "VK Video archive",
                "ru": "Видеоархив VK",
                "de": "VK-Videoarchiv",
                "fr": "Archive vidéo VK",
            },
        },
    ]
    media_seed = [
        {
            "media_type": "photo",
            "source": "local",
            "url": "/assets/bg-hero.jpg",
            "thumbnail_url": "/assets/bg-hero.jpg",
            "title": "D.E.R.F. at Jamfest",
            "alt_text": "D.E.R.F. performing at Jamfest",
            "caption": "Jamfest",
            "lang": None,
            "is_featured": True,
        },
    ]
    site_link_seed = [
        {"key": "vk", "label": "VK", "url": "https://vk.com/derfmusic", "sort_order": 0},
        {"key": "youtube", "label": "YouTube", "url": "https://www.youtube.com/@D_E_R_F", "sort_order": 1},
        {"key": "vk-video", "label": "VK Video", "url": "https://vkvideo.ru/@derfmusic/all", "sort_order": 2},
        {"key": "bandlink", "label": "Band.link", "url": "https://band.link/UXd3W", "sort_order": 3},
    ]
    site_setting_seed = [
        {"key": "site_name", "lang": None, "value": "D.E.R.F."},
        {"key": "site_title_suffix", "lang": "en", "value": "Official"},
        {"key": "site_title_suffix", "lang": "ru", "value": "Официальный сайт"},
        {"key": "site_title_suffix", "lang": "de", "value": "Offizielle Website"},
        {"key": "site_title_suffix", "lang": "fr", "value": "Site officiel"},
        {"key": "site_description", "lang": "en", "value": "D.E.R.F. — official band website"},
        {"key": "site_description", "lang": "ru", "value": "D.E.R.F. — официальный сайт группы"},
        {"key": "site_description", "lang": "de", "value": "D.E.R.F. — offizielle Bandwebsite"},
        {"key": "site_description", "lang": "fr", "value": "D.E.R.F. — site officiel du groupe"},
    ]

    async with AsyncSessionLocal() as session:
        for seed in release_seed:
            result = await session.exec(select(Release).where(Release.slug == seed["slug"]))
            release = result.first()
            if not release:
                release = Release(
                    slug=seed["slug"],
                    external_url=seed["external_url"],
                    sort_order=seed["sort_order"],
                )
                session.add(release)
                await session.commit()
                await session.refresh(release)
            for lang in CATALOG_LANGS:
                tr_result = await session.exec(
                    select(ReleaseTranslation).where(
                        ReleaseTranslation.release_id == release.id,
                        ReleaseTranslation.lang == lang,
                    )
                )
                translation = tr_result.first()
                if not translation:
                    session.add(
                        ReleaseTranslation(
                            release_id=release.id,
                            lang=lang,
                            title=seed["title"],
                            description=seed["description"],
                        )
                    )
                    await session.commit()
                elif seed["title"] and translation.title != seed["title"]:
                    translation.title = seed["title"]
                    session.add(translation)
                    await session.commit()

        for raw_seed in event_seed:
            seed = _normalize_event_seed(raw_seed)
            start_at = datetime.fromisoformat(seed["start_at"])
            result = await session.exec(select(Event).where(Event.title == seed["title"], Event.start_at == start_at))
            event = result.first()
            if not event:
                event = Event(
                    title=seed["title"],
                    venue=seed["venue"],
                    city=seed["city"],
                    start_at=start_at,
                    ticket_url=seed.get("ticket_url"),
                    source_url=seed.get("source_url"),
                )
                session.add(event)
                await session.commit()
                await session.refresh(event)
            for lang, fields in seed["translations"].items():
                tr_result = await session.exec(
                    select(EventTranslation).where(
                        EventTranslation.event_id == event.id,
                        EventTranslation.lang == lang,
                    )
                )
                translation = tr_result.first()
                title = fields.get("title") or seed["title"]
                description = fields.get("description")
                city = fields.get("city")
                if not translation:
                    session.add(
                        EventTranslation(
                            event_id=event.id,
                            lang=lang,
                            title=title,
                            description=description,
                            city=city,
                        )
                    )
                    await session.commit()
                    continue
                translation.title = title
                translation.description = description or translation.description
                translation.city = city or translation.city
                session.add(translation)
                await session.commit()

        for seed in press_seed:
            original_title = seed["translations"].get("ru") or seed["translations"]["en"]
            result = await session.exec(select(PressItem).where(PressItem.url == seed["url"]))
            item = result.first()
            if not item:
                item = PressItem(url=seed["url"], title=original_title, kind=seed["kind"], source=seed["source"])
                session.add(item)
                await session.commit()
                await session.refresh(item)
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

        for seed in media_seed:
            result = await session.exec(select(MediaItem).where(MediaItem.url == seed["url"]))
            item = result.first()
            if not item:
                session.add(MediaItem(**seed))
                await session.commit()
            elif not item.is_featured:
                item.is_featured = True
                item.lang = seed["lang"]
                session.add(item)
                await session.commit()

        for seed in site_link_seed:
            result = await session.exec(select(SiteLink).where(SiteLink.key == seed["key"]))
            if result.first() is None:
                session.add(SiteLink(**seed))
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
