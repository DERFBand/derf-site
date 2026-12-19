"""Localized public photo album titles keyed by a stable album id."""

from __future__ import annotations

PHOTO_ALBUM_TRANSLATIONS: dict[str, dict[str, str]] = {
    "community_wall": {
        "en": "Community wall photos",
        "ru": "Фотографии стены сообщества",
        "de": "Fotos der Community-Pinnwand",
        "fr": "Photos du mur de la communauté",
    },
    "logo": {
        "en": "Logo pictures",
        "ru": "Изображения логотипа",
        "de": "Logo-Bilder",
        "fr": "Images du logo",
    },
    "jamfest_hero": {
        "en": "D.E.R.F. at Jamfest",
        "ru": "D.E.R.F. на Jamfest",
        "de": "D.E.R.F. beim Jamfest",
        "fr": "D.E.R.F. au Jamfest",
    },
    "jamfest_2025_10_26": {
        "en": "D.E.R.F. at JamFest 2025-10-26",
        "ru": "D.E.R.F. на JamFest 2025-10-26",
        "de": "D.E.R.F. beim JamFest 2025-10-26",
        "fr": "D.E.R.F. au JamFest 2025-10-26",
    },
    "money_honey_2024_10_27": {
        "en": "Money Honey Concert Hall 2024-10-27",
        "ru": "Концертный зал Money Honey 2024-10-27",
        "de": "Konzerthalle Money Honey 2024-10-27",
        "fr": "Salle de concert Money Honey 2024-10-27",
    },
    "money_honey_2024_12_15": {
        "en": "Money Honey Concert Hall 2024-12-15",
        "ru": "Концертный зал Money Honey 2024-12-15",
        "de": "Konzerthalle Money Honey 2024-12-15",
        "fr": "Salle de concert Money Honey 2024-12-15",
    },
    "umf_iii_2025": {
        "en": "Underground Metal Fest III (2025-10-01)",
        "ru": "Underground Metal Fest III (2025-10-01)",
        "de": "Underground Metal Fest III (2025-10-01)",
        "fr": "Underground Metal Fest III (2025-10-01)",
    },
    "garagesaraille_2025_07_13": {
        "en": "2025-07-13 GarageSaraille",
        "ru": "2025-07-13 GarageSaraille",
        "de": "2025-07-13 GarageSaraille",
        "fr": "2025-07-13 GarageSaraille",
    },
    "posters": {
        "en": "Posters",
        "ru": "Афиши",
        "de": "Plakate",
        "fr": "Affiches",
    },
    "musicians": {
        "en": "Musicians of D.E.R.F.",
        "ru": "Музыканты группы D.E.R.F.",
        "de": "Musiker der Band D.E.R.F.",
        "fr": "Musiciens du groupe D.E.R.F.",
    },
    "garagesarai_2024_05_25": {
        "en": "GarageSarai concert 25.05.2024",
        "ru": "Концерт ГаражСарай 25.05.2024",
        "de": "Konzert GarageSarai 25.05.2024",
        "fr": "Concert GarageSarai 25.05.2024",
    },
    "garagesarai_2024_02_01": {
        "en": "GarageSarai concert 01.02.2024",
        "ru": "Концерт ГаражСарай 01.02.2024",
        "de": "Konzert GarageSarai 01.02.2024",
        "fr": "Concert GarageSarai 01.02.2024",
    },
    "derf": {
        "en": "D.E.R.F.",
        "ru": "D.E.R.F.",
        "de": "D.E.R.F.",
        "fr": "D.E.R.F.",
    },
}

LEGACY_PHOTO_ALBUM_TITLE_TO_KEY: dict[str, str] = {
    "Community wall photos": "community_wall",
    "Logo pictures": "logo",
    "Homepage hero photograph": "jamfest_hero",
    "D.E.R.F. at Jamfest": "jamfest_hero",
    "D.E.R.F. на JamFest 2025-10-26": "jamfest_2025_10_26",
    "Money Honey Concert Hall 2024-10-27": "money_honey_2024_10_27",
    "Money Honey Concert Hall 2024-12-15": "money_honey_2024_12_15",
    "Underground Metal Fest III (2025-10-01)": "umf_iii_2025",
    "2025-07-13 GarageSaraille": "garagesaraille_2025_07_13",
    "Афиши": "posters",
    "Концерт ГаражСарай 25.05.2024": "garagesarai_2024_05_25",
    "Концерт ГаражСарай 01.02.2024": "garagesarai_2024_02_01",
    "Музыканты группы D.E.R.F.": "musicians",
    "D.E.R.F.": "derf",
}

PHOTO_CATALOG_LANGS = ("en", "ru", "de", "fr")


def photo_album_key(legacy_title: str | None) -> str | None:
    """Return the stable album id for a seeded photo title, if the row is an album photo."""
    if not legacy_title:
        return None
    return LEGACY_PHOTO_ALBUM_TITLE_TO_KEY.get(legacy_title)


def translated_photo_album_title(album_key: str, lang: str) -> str:
    """Return the album title for one catalog language."""
    names = PHOTO_ALBUM_TRANSLATIONS[album_key]
    return names.get(lang) or names["en"]