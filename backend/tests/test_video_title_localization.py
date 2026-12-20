"""Catalogue video titles follow the page language."""

from __future__ import annotations

import pytest

VIDEO_TITLE_VENUE = {
    "en": {
        "concert_hall": "Money Honey Concert Hall",
        "city": "St. Petersburg",
        "premiere": "Premiere Concert",
        "live_city": "Live in St. Petersburg",
        "spb": "SPB",
    },
    "ru": {
        "concert_hall": "Концертный зал Money Honey",
        "city": "Санкт-Петербург",
        "premiere": "Премьерный концерт",
        "live_city": "Концерт в Санкт-Петербурге",
        "spb": "СПб",
    },
    "de": {
        "concert_hall": "Konzerthalle Money Honey",
        "city": "Sankt Petersburg",
        "premiere": "Premierenkonzert",
        "live_city": "Live in Sankt Petersburg",
        "spb": "SPB",
    },
    "fr": {
        "concert_hall": "Salle de concert Money Honey",
        "city": "Saint-Pétersbourg",
        "premiere": "Concert inaugural",
        "live_city": "Live à Saint-Pétersbourg",
        "spb": "SPB",
    },
}
PUBLISHED_JAM_FEST_VAMPIRE = (
    "D.E.R.F. - Вампир, Jam Fest, Money Honey Concert Hall, St. Petersburg, 2026-01-25"
)
PUBLISHED_PREMIERE_VAMPIRE = "D.E.R.F. - Вампир - Premiere Concert, St. Petersburg, 2024-02-01"
ENGLISH_VIDEO_VENUE_MARKERS = (
    "Money Honey Concert Hall",
    "St. Petersburg",
    "Saint-Petersburg",
    "Saint Petersburg",
    "Premiere Concert",
)
FULL_CONCERT = {
    "ru": "полный концерт",
    "de": "vollständiges Konzert",
    "fr": "concert intégral",
}


def _videos_by_source(client, lang=None):
    params = {"media_type": "video"}
    if lang:
        params["lang"] = lang
    response = client.get("/api/v1/media/list", params=params)
    assert response.status_code == 200
    return {item["source_id"]: item for item in response.json()}


@pytest.mark.parametrize("lang", ["en", "en-GB", "ru", "de", "fr"])
def test_video_titles_follow_the_requested_language(client, lang):
    catalog_lang = "en" if lang in {"en", "en-GB"} else lang
    phrases = VIDEO_TITLE_VENUE[catalog_lang]
    videos = _videos_by_source(client, lang)
    jam = videos["456239158"]
    premiere = videos["456239029"]
    festival = videos["456239185"]
    fish = videos["456239076"]
    ionoteka = videos["456239128"]

    assert jam["album_title"] == PUBLISHED_JAM_FEST_VAMPIRE
    assert premiere["album_title"] == PUBLISHED_PREMIERE_VAMPIRE
    assert "Вампир" in jam["title"]
    assert "Вампир" in premiere["title"]
    assert "Вампир" in festival["title"]
    assert "Hideout" in fish["title"]
    assert "Fish Fabrique Nouvelle" in fish["title"]
    assert "Ионотека" in ionoteka["title"]
    assert "Underground Metal Fest" in festival["title"]
    assert phrases["concert_hall"] in jam["title"]
    assert phrases["city"] in jam["title"]
    assert phrases["premiere"] in premiere["title"]
    assert phrases["city"] in premiere["title"]
    assert jam["alt_text"] == jam["title"]
    assert premiere["alt_text"] == premiere["title"]

    if catalog_lang == "en":
        assert jam["title"] == PUBLISHED_JAM_FEST_VAMPIRE
        assert premiere["title"] == PUBLISHED_PREMIERE_VAMPIRE
        return

    for item in videos.values():
        title = item["title"] or ""
        for marker in ENGLISH_VIDEO_VENUE_MARKERS:
            assert marker not in title
    assert ionoteka["title"] == ionoteka["album_title"]
    full_show = videos["456239147"]
    live_city = videos["NQl_Bsry7dA"]
    assert FULL_CONCERT[catalog_lang] in full_show["title"]
    assert "full concert" not in full_show["title"]
    assert phrases["live_city"] in live_city["title"]
    assert "St. Petersburg" not in live_city["title"]
    if catalog_lang == "ru":
        assert "в Санкт-Петербург " not in live_city["title"]
    heavy_metal = videos["ct5OkX1hUqU"]
    assert "Heavy Metal Live" in heavy_metal["title"]
    assert phrases["city"] in heavy_metal["title"]
    rock_fest = videos["456239154"]
    assert phrases["spb"] in rock_fest["title"]
    if catalog_lang == "ru":
        assert "SPB" not in rock_fest["title"]


def test_media_list_without_language_keeps_published_video_titles(client):
    videos = _videos_by_source(client)
    assert videos["456239158"]["title"] == PUBLISHED_JAM_FEST_VAMPIRE
    assert videos["456239029"]["title"] == PUBLISHED_PREMIERE_VAMPIRE
