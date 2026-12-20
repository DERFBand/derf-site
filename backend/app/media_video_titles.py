"""Localized venue and city phrases inside public video titles."""

from __future__ import annotations

# Longest published phrases first so "Money Honey Concert Hall" wins over a
# shorter leftover, "Live in St. Petersburg" keeps the Russian prepositional
# city form, and "Saint-Petersburg" is not split by a later city form.
VIDEO_TITLE_PHRASES: tuple[tuple[str, dict[str, str]], ...] = (
    (
        "heavy metal and hard rock club",
        {
            "ru": "клуб хэви-метала и хард-рока",
            "de": "Heavy-Metal- und Hardrock-Club",
            "fr": "club de heavy metal et de hard rock",
        },
    ),
    (
        "Money Honey Concert Hall",
        {
            "ru": "Концертный зал Money Honey",
            "de": "Konzerthalle Money Honey",
            "fr": "Salle de concert Money Honey",
        },
    ),
    (
        "Full Concert Performance",
        {
            "ru": "полное концертное выступление",
            "de": "vollständige Konzertaufführung",
            "fr": "prestation complète du concert",
        },
    ),
    (
        "official live, full show",
        {
            "ru": "официальная запись, полное выступление",
            "de": "offizielles Live, ganze Show",
            "fr": "live officiel, spectacle complet",
        },
    ),
    (
        "Concert Saint-Petersburg",
        {
            "ru": "Концерт, Санкт-Петербург",
            "de": "Konzert Sankt Petersburg",
            "fr": "Concert Saint-Pétersbourg",
        },
    ),
    (
        "Premiere Concert",
        {
            "ru": "Премьерный концерт",
            "de": "Premierenkonzert",
            "fr": "Concert inaugural",
        },
    ),
    (
        "Live in St. Petersburg",
        {
            "ru": "Концерт в Санкт-Петербурге",
            "de": "Live in Sankt Petersburg",
            "fr": "Live à Saint-Pétersbourg",
        },
    ),
    (
        "Saint-Petersburg",
        {
            "ru": "Санкт-Петербург",
            "de": "Sankt Petersburg",
            "fr": "Saint-Pétersbourg",
        },
    ),
    (
        "Saint Petersburg",
        {
            "ru": "Санкт-Петербург",
            "de": "Sankt Petersburg",
            "fr": "Saint-Pétersbourg",
        },
    ),
    (
        "St. Petersburg",
        {
            "ru": "Санкт-Петербург",
            "de": "Sankt Petersburg",
            "fr": "Saint-Pétersbourg",
        },
    ),
    (
        "full concert",
        {
            "ru": "полный концерт",
            "de": "vollständiges Konzert",
            "fr": "concert intégral",
        },
    ),
    (
        "Live in",
        {
            "ru": "Концерт в",
            "de": "Live in",
            "fr": "Live à",
        },
    ),
    (
        "SPB",
        {
            "ru": "СПб",
            "de": "SPB",
            "fr": "SPB",
        },
    ),
)


def translated_video_title(title: str | None, lang: str | None) -> str | None:
    """Return a video title whose venue and city phrases follow the catalogue language.

    Song names stay as published. Club and festival names that the site already
    keeps in every language stay as published. English and a missing language
    keep the stored title.

    Args:
        title: The stored published title.
        lang: Catalogue language code, or None when the request has no language.

    Returns:
        The title for that language, or the stored title when no phrase applies.
    """
    if not title or lang not in {"ru", "de", "fr"}:
        return title
    translated = title
    for published, names in VIDEO_TITLE_PHRASES:
        translated = translated.replace(published, names[lang])
    return translated
