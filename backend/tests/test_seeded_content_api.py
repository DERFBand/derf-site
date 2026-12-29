from __future__ import annotations

import hashlib
from pathlib import Path

import pytest

from app.media_albums import PHOTO_ALBUM_TRANSLATIONS, PHOTO_CATALOG_LANGS
from app.song_lyrics import PUBLISHED_SONG_LYRICS

PUBLISHED_LYRIC_DIGESTS = {
    "vampir": "388ab4971250a2748424c5b022bfafd3c7fc26573e747196a5aaa986e89eb906",
    "das-licht": "db34af05651faac909b8ae62fabf3087645722cd3c519bd88ccf319df89f2963",
    "existential-misery": "32fbdfab59447ebadd339d82a066cd410a51f5d83ba805d5735e993425878e57",
    "hideout": "54ab85e1148193bbc5e39a5226bb363551f1b15f2c932c8fdca3ed45f29815aa",
    "memory": "d1b19b362db72eb00ea4872ba8f0f8dc7469bec855545c3931057dad5824f350",
    "overn-over": "aefad46a63f9045a8feb613b73fbe5ca6dabcd62815b1272c1a587da9e6fea7c",
    "save-your-life": "c1e70127eb177cefb711546fa55987513b4c568e20b37f08251a88d96e0a9039",
    "schmerz": "b0356e66568e718d5324384727b3d478afa97b331a2886b3eea9651460205469",
    "time-of-requital": "54660bb1f664daac27a18a7ba9918341b6db09f18ee9f0b0b2e70b9568744c80",
    "vollstandig": "2dde12d8875f025456ebde3e86864c56634fb874cc540051a9aa26a69f8cf286",
    "you": "533eebdbc63dd6bec544e64313caa9ee1284f60e2bee982507fea4bfdc1c8a9f",
}

PUBLISHED_YOUTUBE_VIDEO_IDS = {
    "ct5OkX1hUqU",
    "yCVuKnw-mR0",
    "7ExGPZ115b0",
    "bvlR_zhgGik",
    "GUPDm2I2Kp4",
    "JuXqh1KmCv8",
    "eMpmmPSUY9M",
    "_8eiORZbt0I",
    "9kMDQy3pPz8",
    "KdHPYvII7Ic",
    "6JrZkotzIro",
    "NQl_Bsry7dA",
    "m2gLL2wddSQ",
}
PUBLISHED_YOUTUBE_TITLES = {
    "ct5OkX1hUqU": "D.E.R.F. - Save Your Life, 2024-10-27, Money Honey Concert Hall",
    "yCVuKnw-mR0": "D.E.R.F. - Save Your Life, 2024-10-27, Money Honey Concert Hall",
    "7ExGPZ115b0": "D.E.R.F. - Existential Misery, 2024-11-17, Fish Fabrique Nouvelle",
    "bvlR_zhgGik": "D.E.R.F. - Hideout, 2024-10-27, Money Honey",
    "GUPDm2I2Kp4": "D.E.R.F. - Вампир, 2024-10-27, Money Honey Concert Hall",
    "JuXqh1KmCv8": "D.E.R.F. - Das Licht, 2024-11-17, Fish Fabrique Nouvelle",
    "eMpmmPSUY9M": "D.E.R.F. - Vollständig, 2024-10-27, Money Honey Concert Hall",
    "_8eiORZbt0I": "D.E.R.F. - Hideout, 2024-11-17, Fish Fabrique Nouvelle",
    "9kMDQy3pPz8": "D.E.R.F. - Time of Requital, 2024-11-17, Fish Fabrique Nouvelle",
    "KdHPYvII7Ic": "D.E.R.F. - You, 2024-11-17, Fish Fabrique Nouvelle",
    "6JrZkotzIro": "D.E.R.F. - Over & Over, 2024-11-17, Fish Fabrique Nouvelle",
    "NQl_Bsry7dA": "D.E.R.F. - Vollständig, 2024-02-01, ГаражСарай",
    "m2gLL2wddSQ": "D.E.R.F. - Concert announcement, 2024-02-01, ГаражСарай",
}


def test_engine_uses_the_sqlite_url_set_before_import():
    from app.db.session import engine

    assert str(engine.url).startswith("sqlite+aiosqlite:///")


def test_home_content_includes_seeded_db_data(client):
    response = client.get("/api/v1/content/home", params={"lang": "en"})
    assert response.status_code == 200
    data = response.json()

    assert data["latest_release"] is None
    assert len(data["press_items"]) > 0
    assert len(data["site_links"]) > 0


def test_home_press_prioritises_external_interviews_over_vk_articles(client):
    home = client.get("/api/v1/content/home", params={"lang": "en"}).json()
    urls = [item["url"] for item in home["press_items"]]
    assert urls[:2] == [
        "https://muzsmi.ru/2024/12/18/gruppa-d-e-r-f-4-yazika-i-1-cel-na-troix/",
        "http://www.heavymusic.ru/article/1009/",
    ]
    assert all(item["kind"] == "interview" for item in home["press_items"][:2])
    press_page = client.get("/api/v1/content/press", params={"lang": "en"}).json()
    assert press_page[0]["url"] == "https://vk.com/@derfmusic-blagodarnosti-post-1"
    assert urls[0] != press_page[0]["url"]


def _release_by_slug(releases, slug: str) -> dict:
    matches = [item for item in releases if item["slug"] == slug]
    assert len(matches) == 1
    return matches[0]


def test_seeded_releases_show_published_titles_covers_and_dates(client):
    response = client.get("/api/v1/content/releases", params={"lang": "en"})
    assert response.status_code == 200
    releases = response.json()
    vollstandig = _release_by_slug(releases, "UXd3W")
    hideout = _release_by_slug(releases, "SJMpv")

    assert vollstandig["title"] == "Vollständig"
    assert hideout["title"] == "Hideout"
    assert vollstandig["cover_url"].endswith(
        "7429ee4b-6311-c55c-e8b7-e87a6975f808/cover.jpg/500x500bb.jpg"
    )
    assert hideout["cover_url"].endswith(
        "6cfb325b-4913-3dfe-abff-01232daa3d5e/cover.png/500x500bb.jpg"
    )
    assert str(vollstandig["release_date"]).startswith("2025-08-15")
    assert str(hideout["release_date"]).startswith("2024-02-02")
    assert vollstandig["playback_url"] == "https://www.youtube.com/watch?v=TTzgTo5lWBg"
    assert hideout["playback_url"] == "/assets/audio/hideout.mp3"
    hideout_audio = (
        Path(__file__).resolve().parents[2]
        / "frontend"
        / "public"
        / "assets"
        / "audio"
        / "hideout.mp3"
    )
    assert hideout_audio.is_file()
    assert hideout_audio.stat().st_size > 5_000_000
    assert releases[0]["title"] == "Vollständig"
    assert releases[0]["slug"] == "UXd3W"

    russian = client.get("/api/v1/content/releases", params={"lang": "ru"})
    assert russian.status_code == 200
    russian_rows = russian.json()
    assert _release_by_slug(russian_rows, "UXd3W")["title"] == "Vollständig"
    assert _release_by_slug(russian_rows, "SJMpv")["title"] == "Hideout"
    assert russian_rows[0]["title"] == "Vollständig"


def _streaming_links_by_service(release: dict) -> dict:
    return {item["service"]: item["url"] for item in release["streaming_links"]}


def test_seeded_releases_name_published_streaming_services(client):
    releases = client.get("/api/v1/content/releases", params={"lang": "en"}).json()
    vollstandig_release = _release_by_slug(releases, "UXd3W")
    hideout_release = _release_by_slug(releases, "SJMpv")
    vollstandig = _streaming_links_by_service(vollstandig_release)
    hideout = _streaming_links_by_service(hideout_release)

    assert list(vollstandig) == [
        "spotify",
        "yandex",
        "vk",
        "apple",
        "deezer",
        "kion",
        "zvuk",
        "youtube-music",
    ]
    assert vollstandig["spotify"] == "https://open.spotify.com/album/2J79c26jw3fviDgsM2tDVl"
    assert vollstandig["yandex"] == "https://music.yandex.ru/album/37870959"
    assert vollstandig["vk"] == "https://music.vk.com/link/VVDuG"
    assert (
        vollstandig["apple"]
        == "https://music.apple.com/us/album/vollst%C3%A4ndig-single/1833993509"
    )
    assert vollstandig["deezer"] == "https://www.deezer.com/album/806683471"
    assert vollstandig["kion"] == "https://music.mts.ru/album/37870959"
    assert vollstandig["zvuk"] == "https://zvuk.com/release/40824805"
    assert vollstandig["youtube-music"] == "https://music.youtube.com/watch?v=TTzgTo5lWBg"
    assert vollstandig_release["unavailable_services"] == []
    assert hideout_release["unavailable_services"] == []

    assert list(hideout) == [
        "spotify",
        "yandex",
        "vk",
        "apple",
        "deezer",
        "kion",
        "zvuk",
        "youtube-music",
    ]
    assert hideout["spotify"] == "https://open.spotify.com/album/6U0hMO7CqsU423dulxNl8Y"
    assert hideout["yandex"] == "https://music.yandex.ru/album/37503087"
    assert hideout["vk"] == "https://music.vk.com/link/VNhvF"
    assert hideout["apple"] == "https://music.apple.com/us/album/hideout-single/1827981192"
    assert hideout["deezer"] == "https://www.deezer.com/album/791613791"
    assert hideout["kion"] == "https://music.mts.ru/album/37503087"
    assert hideout["zvuk"] == "https://zvuk.com/release/39699247"
    assert hideout["youtube-music"] == "https://music.youtube.com/watch?v=JsUwmc7IghY"


def test_reseed_corrects_an_existing_release_row(client):
    import asyncio

    from sqlmodel import select

    from app.catalog_admin.seed import seed_default_content
    from app.db.session import AsyncSessionLocal
    from app.models import Release, ReleaseStreamingLink, ReleaseTranslation

    async def spoil_seeded_release() -> None:
        async with AsyncSessionLocal() as session:
            result = await session.exec(select(Release).where(Release.slug == "UXd3W"))
            release = result.first()
            release.cover_url = None
            release.release_date = None
            release.playback_url = "https://open.spotify.com/embed/album/2J79c26jw3fviDgsM2tDVl"
            session.add(release)
            spotify_result = await session.exec(
                select(ReleaseStreamingLink).where(
                    ReleaseStreamingLink.release_id == release.id,
                    ReleaseStreamingLink.service == "spotify",
                )
            )
            spotify = spotify_result.first()
            spotify.url = "https://example.com/wrong-spotify"
            session.add(spotify)
            zvuk_result = await session.exec(
                select(ReleaseStreamingLink).where(
                    ReleaseStreamingLink.release_id == release.id,
                    ReleaseStreamingLink.service == "zvuk",
                )
            )
            zvuk = zvuk_result.first()
            zvuk.url = "https://example.com/wrong-zvuk"
            session.add(zvuk)
            tr_result = await session.exec(
                select(ReleaseTranslation).where(
                    ReleaseTranslation.release_id == release.id,
                    ReleaseTranslation.lang == "en",
                )
            )
            translation = tr_result.first()
            translation.title = None
            session.add(translation)
            hideout_result = await session.exec(select(Release).where(Release.slug == "SJMpv"))
            hideout = hideout_result.first()
            hideout_links = await session.exec(
                select(ReleaseStreamingLink).where(ReleaseStreamingLink.release_id == hideout.id)
            )
            for link in hideout_links.all():
                await session.delete(link)
            hideout_tr = await session.exec(
                select(ReleaseTranslation).where(
                    ReleaseTranslation.release_id == hideout.id,
                    ReleaseTranslation.lang == "en",
                )
            )
            hideout_translation = hideout_tr.first()
            hideout_translation.title = "D.E.R.F. -- Hideout"
            session.add(hideout_translation)
            hideout_ru = await session.exec(
                select(ReleaseTranslation).where(
                    ReleaseTranslation.release_id == hideout.id,
                    ReleaseTranslation.lang == "ru",
                )
            )
            hideout_ru_translation = hideout_ru.first()
            hideout_ru_translation.title = "D.E.R.F. -- Hideout"
            session.add(hideout_ru_translation)
            await session.commit()

    asyncio.run(spoil_seeded_release())
    spoiled = client.get("/api/v1/content/releases", params={"lang": "en"}).json()
    spoiled_vollstandig = _release_by_slug(spoiled, "UXd3W")
    assert spoiled_vollstandig["title"] is None
    assert (
        spoiled_vollstandig["playback_url"]
        == "https://open.spotify.com/embed/album/2J79c26jw3fviDgsM2tDVl"
    )
    spoiled_links = _streaming_links_by_service(spoiled_vollstandig)
    assert spoiled_links["spotify"] == "https://example.com/wrong-spotify"
    assert spoiled_links["zvuk"] == "https://example.com/wrong-zvuk"
    spoiled_hideout = _release_by_slug(spoiled, "SJMpv")
    assert spoiled_hideout["title"] == "D.E.R.F. -- Hideout"
    assert spoiled_hideout["streaming_links"] == []
    spoiled_ru = client.get("/api/v1/content/releases", params={"lang": "ru"}).json()
    assert _release_by_slug(spoiled_ru, "SJMpv")["title"] == "D.E.R.F. -- Hideout"

    asyncio.run(seed_default_content())
    repaired_rows = client.get("/api/v1/content/releases", params={"lang": "en"}).json()
    repaired = _release_by_slug(repaired_rows, "UXd3W")
    repaired_hideout = _release_by_slug(repaired_rows, "SJMpv")
    assert repaired["title"] == "Vollständig"
    assert repaired["cover_url"]
    assert repaired["playback_url"] == "https://www.youtube.com/watch?v=TTzgTo5lWBg"
    assert str(repaired["release_date"]).startswith("2025-08-15")
    repaired_links = _streaming_links_by_service(repaired)
    assert repaired_links["spotify"] == "https://open.spotify.com/album/2J79c26jw3fviDgsM2tDVl"
    assert repaired_links["youtube-music"] == "https://music.youtube.com/watch?v=TTzgTo5lWBg"
    assert repaired_links["zvuk"] == "https://zvuk.com/release/40824805"
    assert repaired["unavailable_services"] == []
    assert repaired_hideout["title"] == "Hideout"
    hideout_links = _streaming_links_by_service(repaired_hideout)
    assert hideout_links["zvuk"] == "https://zvuk.com/release/39699247"
    assert hideout_links["youtube-music"] == "https://music.youtube.com/watch?v=JsUwmc7IghY"
    assert repaired_hideout["unavailable_services"] == []
    assert hideout_links["spotify"] == "https://open.spotify.com/album/6U0hMO7CqsU423dulxNl8Y"
    repaired_ru = client.get("/api/v1/content/releases", params={"lang": "ru"}).json()
    assert _release_by_slug(repaired_ru, "UXd3W")["title"] == "Vollständig"
    assert _release_by_slug(repaired_ru, "SJMpv")["title"] == "Hideout"


def test_song_catalogue_lists_published_vk_metadata(client):
    response = client.get("/api/v1/content/songs")
    assert response.status_code == 200
    songs = response.json()
    titles = [item["title"] for item in songs]
    assert titles == [
        "Вампир",
        "Das Licht",
        "Existential Misery",
        "Hideout",
        "Memory",
        "Over'n'Over",
        "Save Your Life",
        "Schmerz",
        "Time of Requital",
        "Vollständig",
        "You",
        "Ловец",
        "The Flood",
    ]
    by_title = {item["title"]: item for item in songs}
    assert by_title["Вампир"]["language"] == "ru"
    assert by_title["Вампир"]["author"] == "Alexey Dobrov"
    assert by_title["Вампир"]["year_label"] == "2003"
    assert by_title["Existential Misery"]["author"] == "Andrey Filippov"
    assert by_title["Existential Misery"]["year_label"] == "2022, 2025"
    assert by_title["Schmerz"]["language"] == "de,fr,en,ru"
    assert by_title["Vollständig"]["duration"] == "3:50"
    assert by_title["Hideout"]["duration"] == "3:51"
    vollstandig_credit = by_title["Vollständig"]["recording_credit"]
    assert "Captain Drake" in vollstandig_credit
    assert "Captain Drake recording studio" in vollstandig_credit
    assert "Студия" not in vollstandig_credit
    assert by_title["Ловец"]["language"] == "ru"
    assert by_title["The Flood"]["language"] == "en"
    assert by_title["Ловец"]["is_live"] is True
    assert by_title["The Flood"]["is_live"] is True
    assert by_title["Hideout"]["is_live"] is False
    published_durations = {
        "Вампир": "3:41",
        "Das Licht": "3:25",
        "Existential Misery": "4:46",
        "Hideout": "3:51",
        "Memory": "3:21",
        "Over'n'Over": "3:18",
        "Save Your Life": "4:06",
        "Schmerz": "5:26",
        "Time of Requital": "4:44",
        "Vollständig": "3:50",
        "You": "4:30",
        "Ловец": "3:57",
        "The Flood": "4:49",
    }
    for title, duration in published_durations.items():
        assert by_title[title]["duration"] == duration
    assert by_title["Hideout"]["duration"] != "3:42"
    assert by_title["Vollständig"]["duration"] != "3:47"
    assert by_title["Das Licht"]["year_label"] is None
    assert by_title["Over'n'Over"]["year_label"] is None
    assert by_title["Schmerz"]["year_label"] is None
    assert by_title["Ловец"]["year_label"] == "2026"
    assert by_title["The Flood"]["year_label"] == "2026"
    studio_titles = {"Hideout", "Vollständig"}
    for song in songs:
        if song["title"] in studio_titles:
            assert song["recording_credit"]
        else:
            assert song["recording_credit"] is None
    hideout = by_title["Hideout"]
    assert hideout["playback_url"] == "https://vkvideo.ru/video-211531138_456239189"
    assert by_title["Vollständig"]["playback_url"] == "https://www.youtube.com/watch?v=TTzgTo5lWBg"
    assert by_title["Schmerz"]["playback_url"] == "https://vkvideo.ru/video-211531138_456239190"

    lyrics_article = "https://vk.com/@derfmusic-teksty-pesen-derf"
    live_archive = "https://vkvideo.ru/@derfmusic/all"
    for song in songs:
        assert song["source_url"]
        assert song["playback_url"]
        assert "spotify.com" not in song["playback_url"]
        assert not song["playback_url"].startswith("/assets/audio/")
        if song["is_live"]:
            assert song["source_url"] == live_archive
            assert not song["lyrics"]
        else:
            assert song["source_url"] == lyrics_article
            assert song["lyrics"] == PUBLISHED_SONG_LYRICS[song["slug"]]
            digest = hashlib.sha256(song["lyrics"].encode()).hexdigest()
            assert digest == PUBLISHED_LYRIC_DIGESTS[song["slug"]]
            assert "vk.com" not in song["lyrics"]


def test_reseed_restores_song_video_playback(client):
    import asyncio

    from sqlmodel import select

    from app.catalog_admin.seed import seed_default_content
    from app.db.session import AsyncSessionLocal
    from app.models import Song

    async def spoil_song_playback() -> None:
        async with AsyncSessionLocal() as session:
            hideout = (await session.exec(select(Song).where(Song.slug == "hideout"))).first()
            hideout.playback_url = "https://open.spotify.com/embed/album/6U0hMO7CqsU423dulxNl8Y"
            session.add(hideout)
            vollstandig = (
                await session.exec(select(Song).where(Song.slug == "vollstandig"))
            ).first()
            vollstandig.playback_url = "https://open.spotify.com/embed/album/2J79c26jw3fviDgsM2tDVl"
            session.add(vollstandig)
            await session.commit()

    asyncio.run(spoil_song_playback())
    spoiled = {item["title"]: item for item in client.get("/api/v1/content/songs").json()}
    assert (
        spoiled["Hideout"]["playback_url"]
        == "https://open.spotify.com/embed/album/6U0hMO7CqsU423dulxNl8Y"
    )
    assert (
        spoiled["Vollständig"]["playback_url"]
        == "https://open.spotify.com/embed/album/2J79c26jw3fviDgsM2tDVl"
    )

    asyncio.run(seed_default_content())
    repaired = {item["title"]: item for item in client.get("/api/v1/content/songs").json()}
    assert repaired["Hideout"]["playback_url"] == "https://vkvideo.ru/video-211531138_456239189"
    assert repaired["Vollständig"]["playback_url"] == "https://www.youtube.com/watch?v=TTzgTo5lWBg"


def test_reseed_restores_published_song_lyrics(client):
    import asyncio

    from sqlmodel import select

    from app.catalog_admin.seed import seed_default_content
    from app.db.session import AsyncSessionLocal
    from app.models import Song

    async def spoil_song_lyrics() -> None:
        async with AsyncSessionLocal() as session:
            hideout = (await session.exec(select(Song).where(Song.slug == "hideout"))).first()
            hideout.lyrics = None
            session.add(hideout)
            await session.commit()

    asyncio.run(spoil_song_lyrics())
    spoiled = client.get("/api/v1/content/songs/hideout").json()
    assert not spoiled["lyrics"]

    asyncio.run(seed_default_content())
    repaired = client.get("/api/v1/content/songs/hideout").json()
    assert repaired["lyrics"] == PUBLISHED_SONG_LYRICS["hideout"]


OFFICIAL_SITE_LINKS = {
    "vk": "https://vk.com/derfmusic",
    "telegram": "https://t.me/derfmusic",
    "youtube": "https://www.youtube.com/@D_E_R_F",
    "vk-video": "https://vkvideo.ru/@derfmusic/all",
    "bandlink": "https://band.link/UXd3W",
    "bandlink-hideout": "https://band.link/SJMpv",
    "spotify": "https://open.spotify.com/artist/1g3kmesF1yDv9H0UspSfMJ",
    "yandex-music": "https://music.yandex.ru/artist/24485245",
    "vk-music": "https://vk.com/artist/195301243240341639",
    "apple-music": "https://music.apple.com/us/artist/derf/585370415",
    "deezer": "https://www.deezer.com/artist/337054041",
    "zvuk": "https://zvuk.com/artist/213350202",
    "youtube-music": "https://music.youtube.com/channel/UCaOCRCAA9UuWJBdMyh_Dhjw",
    "kion": "https://music.mts.ru/artist/24485245",
    "tiktok": "https://www.tiktok.com/@derfmusic",
    "instagram": "https://www.instagram.com/derf.band/",
    "musicbrainz": "https://musicbrainz.org/artist/2eb66e08-5199-4f3b-9508-82dff8564ea9",
    "discogs": "https://www.discogs.com/artist/18723837-D-E-R-F",
    "wikidata": "https://www.wikidata.org/wiki/Q142843594",
}


def test_song_by_slug_returns_catalogue_row(client):
    response = client.get("/api/v1/content/songs/vampir")
    assert response.status_code == 200
    body = response.json()
    assert body["slug"] == "vampir"
    assert body["title"] == "Вампир"
    assert body["language"] == "ru"
    assert body["year_label"] == "2003"
    assert body["duration"] == "3:41"
    assert body["recording_credit"] is None
    assert body["lyrics"] == PUBLISHED_SONG_LYRICS["vampir"]


def test_live_song_by_slug_has_no_published_lyrics(client):
    response = client.get("/api/v1/content/songs/lovets")
    assert response.status_code == 200
    body = response.json()
    assert body["slug"] == "lovets"
    assert body["is_live"] is True
    assert not body["lyrics"]


def test_song_lyrics_stay_in_the_published_language(client):
    english = client.get("/api/v1/content/songs/vampir", params={"lang": "en"}).json()
    russian = client.get("/api/v1/content/songs/vampir", params={"lang": "ru"}).json()
    german = client.get("/api/v1/content/songs/hideout", params={"lang": "de"}).json()
    french = client.get("/api/v1/content/songs/hideout", params={"lang": "fr"}).json()
    assert english["lyrics"] == russian["lyrics"] == PUBLISHED_SONG_LYRICS["vampir"]
    assert german["lyrics"] == french["lyrics"] == PUBLISHED_SONG_LYRICS["hideout"]


def test_song_by_slug_returns_not_found_for_unknown_slug(client):
    assert client.get("/api/v1/content/songs/not-in-catalogue").status_code == 404


def test_song_by_slug_rejects_invalid_slug(client):
    assert client.get("/api/v1/content/songs/Vampir").status_code == 404


def _links_by_key(links: list[dict]) -> dict[str, dict]:
    return {item["key"]: item for item in links}


def test_links_endpoint_returns_seeded_links(client):
    response = client.get("/api/v1/content/links", params={"lang": "en"})
    assert response.status_code == 200
    links = _links_by_key(response.json())
    assert set(links) == set(OFFICIAL_SITE_LINKS)
    for key, url in OFFICIAL_SITE_LINKS.items():
        assert links[key]["url"] == url

    home = client.get("/api/v1/content/home", params={"lang": "en"})
    assert home.status_code == 200
    home_links = _links_by_key(home.json()["site_links"])
    assert set(home_links) == set(OFFICIAL_SITE_LINKS)
    for key, url in OFFICIAL_SITE_LINKS.items():
        assert home_links[key]["url"] == url


def test_youtube_site_link_is_the_artist_channel(client):
    artist_channel = "https://www.youtube.com/@D_E_R_F"
    links = _links_by_key(client.get("/api/v1/content/links", params={"lang": "en"}).json())
    home_links = _links_by_key(
        client.get("/api/v1/content/home", params={"lang": "en"}).json()["site_links"]
    )
    assert links["youtube"]["url"] == artist_channel
    assert home_links["youtube"]["url"] == artist_channel
    assert links["youtube"]["url"] != links["youtube-music"]["url"]


@pytest.mark.parametrize(
    (
        "lang",
        "yandex_label",
        "vk_music_label",
        "vk_video_label",
        "zvuk_label",
        "hideout_label",
        "kion_label",
    ),
    [
        ("en", "Yandex Music", "VK Music", "VK Video", "Zvuk", "Band.link: Hideout", "KION Music"),
        (
            "en-GB",
            "Yandex Music",
            "VK Music",
            "VK Video",
            "Zvuk",
            "Band.link: Hideout",
            "KION Music",
        ),
        (
            "ru",
            "Яндекс Музыка",
            "VK Музыка",
            "VK Видео",
            "Звук",
            "Band.link: Hideout",
            "КИОН Музыка",
        ),
        ("de", "Yandex Musik", "VK Musik", "VK Video", "Zvuk", "Band.link: Hideout", "KION Music"),
        (
            "fr",
            "Yandex Musique",
            "VK Musique",
            "VK Vidéo",
            "Zvuk",
            "Band.link: Hideout",
            "KION Music",
        ),
    ],
)
def test_links_endpoint_localizes_labels(
    client,
    lang,
    yandex_label,
    vk_music_label,
    vk_video_label,
    zvuk_label,
    hideout_label,
    kion_label,
):
    response = client.get("/api/v1/content/links", params={"lang": lang})
    assert response.status_code == 200
    links = _links_by_key(response.json())
    assert links["yandex-music"]["label"] == yandex_label
    assert links["vk-music"]["label"] == vk_music_label
    assert links["vk-video"]["label"] == vk_video_label
    assert links["zvuk"]["label"] == zvuk_label
    assert links["bandlink-hideout"]["label"] == hideout_label
    assert links["kion"]["label"] == kion_label
    assert links["telegram"]["label"] == "Telegram"
    assert links["bandlink"]["label"] == "Band.link: Vollständig"
    assert links["youtube"]["url"] == OFFICIAL_SITE_LINKS["youtube"]
    assert links["youtube-music"]["label"] == "YouTube Music"
    assert links["youtube-music"]["url"] == OFFICIAL_SITE_LINKS["youtube-music"]
    assert links["youtube-music"]["url"] != links["youtube"]["url"]
    assert links["tiktok"]["url"] == OFFICIAL_SITE_LINKS["tiktok"]
    assert links["instagram"]["label"] == "Instagram"
    assert links["instagram"]["url"] == OFFICIAL_SITE_LINKS["instagram"]
    assert links["musicbrainz"]["url"] == OFFICIAL_SITE_LINKS["musicbrainz"]
    assert links["discogs"]["url"] == OFFICIAL_SITE_LINKS["discogs"]
    assert links["wikidata"]["url"] == OFFICIAL_SITE_LINKS["wikidata"]


def test_reseed_inserts_a_missing_official_link(client):
    import asyncio

    from sqlmodel import select

    from app.catalog_admin.seed import seed_default_content
    from app.db.session import AsyncSessionLocal
    from app.models import SiteLink

    async def drop_telegram() -> None:
        async with AsyncSessionLocal() as session:
            result = await session.exec(select(SiteLink).where(SiteLink.key == "telegram"))
            item = result.first()
            await session.delete(item)
            await session.commit()

    asyncio.run(drop_telegram())
    missing = _links_by_key(client.get("/api/v1/content/links", params={"lang": "en"}).json())
    assert "telegram" not in missing

    asyncio.run(seed_default_content())
    restored = _links_by_key(client.get("/api/v1/content/links", params={"lang": "en"}).json())
    assert restored["telegram"]["url"] == OFFICIAL_SITE_LINKS["telegram"]


def test_reseed_corrects_an_existing_official_link(client):
    import asyncio

    from sqlmodel import select

    from app.catalog_admin.seed import seed_default_content
    from app.db.session import AsyncSessionLocal
    from app.models import SiteLink

    async def spoil_bandlink() -> None:
        async with AsyncSessionLocal() as session:
            result = await session.exec(select(SiteLink).where(SiteLink.key == "bandlink"))
            item = result.first()
            item.url = "https://band.link/wrong"
            item.label = "Band.link"
            item.sort_order = 99
            session.add(item)
            await session.commit()

    asyncio.run(spoil_bandlink())
    stale = _links_by_key(client.get("/api/v1/content/links", params={"lang": "en"}).json())
    assert stale["bandlink"]["url"] == "https://band.link/wrong"
    assert stale["bandlink"]["sort_order"] == 99

    asyncio.run(seed_default_content())
    restored = _links_by_key(client.get("/api/v1/content/links", params={"lang": "en"}).json())
    assert restored["bandlink"]["url"] == OFFICIAL_SITE_LINKS["bandlink"]
    assert restored["bandlink"]["sort_order"] == 4
    stored = _links_by_key(client.get("/api/v1/content/links").json())
    assert stored["bandlink"]["label"] == "Band.link: Vollständig"


def test_media_endpoint_returns_the_concert_photo_in_both_languages(client):
    en_response = client.get("/api/v1/media/list", params={"lang": "en"})
    ru_response = client.get("/api/v1/media/list", params={"lang": "ru"})

    assert en_response.status_code == 200
    assert ru_response.status_code == 200
    for payload in (en_response.json(), ru_response.json()):
        urls = {item["url"] for item in payload}
        assert "/assets/bg-hero.jpg" in urls
        assert "/assets/logo-placeholder.svg" not in urls
        assert any(item["is_featured"] for item in payload)


def test_featured_media_prefers_the_latest_past_gig_over_manual_jamfest_flag(client, monkeypatch):
    from datetime import datetime
    from zoneinfo import ZoneInfo

    frozen_now = datetime(2026, 12, 25, 12, 0, tzinfo=ZoneInfo("Europe/Moscow"))
    monkeypatch.setattr("app.show_time.show_now", lambda: frozen_now)
    monkeypatch.setattr("app.home_featured_media.show_now", lambda: frozen_now)
    english = client.get("/api/v1/media/list", params={"lang": "en", "featured_only": True})
    german = client.get("/api/v1/media/list", params={"lang": "de", "featured_only": True})
    french = client.get("/api/v1/media/list", params={"lang": "fr", "featured_only": True})
    home_en = client.get("/api/v1/content/home", params={"lang": "en"})
    assert english.status_code == 200
    assert german.status_code == 200
    assert french.status_code == 200
    assert home_en.status_code == 200

    featured_en = english.json()
    assert len(featured_en) >= 3
    card = featured_en[0]
    assert card["media_type"] == "photo"
    assert card["url"] == "/assets/gallery/photos/457239546.jpg"
    assert any("2026-12-19" in item["title"] for item in featured_en)
    assert any("Свежесть Фест" in item["title"] for item in featured_en)
    assert german.json()[0]["url"] == card["url"]
    assert french.json()[0]["url"] == card["url"]

    home_featured = home_en.json()["featured_media"]
    assert home_featured[0]["url"] == card["url"]

    all_english = client.get("/api/v1/media/list", params={"lang": "en"}).json()
    not_featured = next(item for item in all_english if item["url"] == "/assets/bg-hero.jpg")
    assert not_featured["is_featured"] is False
    jamfest = next(
        item for item in all_english if item["url"] == "/assets/gallery/photos/457239447.jpg"
    )
    assert jamfest["is_featured"] is True
    assert all(item["url"] != jamfest["url"] for item in featured_en)


def test_media_gallery_lists_public_photos_and_videos_in_both_languages(client):
    from pathlib import Path

    public_root = Path(__file__).resolve().parents[2] / "frontend" / "public"
    english = client.get("/api/v1/media/list", params={"lang": "en"})
    russian = client.get("/api/v1/media/list", params={"lang": "ru"})
    assert english.status_code == 200
    assert russian.status_code == 200

    english_items = english.json()
    russian_items = russian.json()
    assert russian_items

    seeded_english = [item for item in english_items if item["lang"] is None]
    seeded_russian = [item for item in russian_items if item["lang"] is None]
    assert {item["id"] for item in seeded_english} == {item["id"] for item in seeded_russian}

    photos = [item for item in seeded_russian if item["media_type"] == "photo"]
    videos = [item for item in seeded_russian if item["media_type"] == "video"]
    vk_videos = [item for item in videos if item["url"].startswith("https://vkvideo.ru/")]
    youtube_videos = [item for item in videos if item["url"].startswith("https://www.youtube.com/")]
    assert len(photos) >= 400
    assert len(vk_videos) == 80
    assert len(youtube_videos) == 13
    assert len(videos) == 93
    assert all(item["url"] != "/assets/logo-placeholder.svg" for item in russian_items)
    assert all(
        "logo-placeholder" not in (item.get("thumbnail_url") or "") for item in russian_items
    )

    cdn_markers = ("vkuserphoto.ru", "userapi.com", "okcdn.ru", "ytimg.com", "mycdn.me")
    for item in photos:
        assert item["url"].startswith("/assets/")
        assert not any(marker in item["url"] for marker in cdn_markers)
        photo_path = public_root / item["url"].lstrip("/")
        assert photo_path.is_file(), item["url"]
    for item in videos:
        assert item["url"].startswith("https://vkvideo.ru/") or item["url"].startswith(
            "https://www.youtube.com/"
        )
        thumb = item["thumbnail_url"]
        assert thumb.startswith("/assets/gallery/videos/")
        assert not any(marker in thumb for marker in cdn_markers)
        assert (public_root / thumb.lstrip("/")).is_file(), thumb


def test_gallery_matches_the_published_youtube_catalog_and_keeps_vk_copies(client):
    videos = [
        item
        for item in client.get("/api/v1/media/list", params={"lang": "en"}).json()
        if item["media_type"] == "video"
    ]
    youtube_videos = [item for item in videos if item["source"] == "youtube"]
    rutube_videos = [
        item for item in videos if item["source"] == "rutube" or "rutube.ru" in item["url"]
    ]
    youtube_ids = {item["source_id"] for item in youtube_videos}

    assert youtube_ids == PUBLISHED_YOUTUBE_VIDEO_IDS
    assert {item["source_id"]: item["title"] for item in youtube_videos} == PUBLISHED_YOUTUBE_TITLES
    assert all(item["alt_text"] == item["title"] for item in youtube_videos)
    assert all(
        item["url"] == f"https://www.youtube.com/watch?v={item['source_id']}"
        for item in youtube_videos
    )
    assert rutube_videos == []

    hideout_vk = next(item for item in videos if item["source_id"] == "456239076")
    hideout_youtube = next(item for item in videos if item["source_id"] == "_8eiORZbt0I")
    assert hideout_vk["source"] == "vk"
    assert hideout_youtube["source"] == "youtube"
    assert "Hideout" in hideout_vk["title"]
    assert "Hideout" in hideout_youtube["title"]
    assert "2024-11-17" in hideout_vk["title"]
    assert "2024-11-17" in hideout_youtube["title"]
    assert "Fish Fabrique" in hideout_vk["title"]
    assert "Fish Fabrique" in hideout_youtube["title"]


PHOTO_ALBUM_NAMES = {
    lang: {names[lang] for names in PHOTO_ALBUM_TRANSLATIONS.values()}
    for lang in PHOTO_CATALOG_LANGS
}


@pytest.mark.parametrize(
    ("lang", "catalog_lang"),
    [("en", "en"), ("en-GB", "en"), ("ru", "ru"), ("de", "de"), ("fr", "fr")],
)
def test_media_album_names_follow_the_requested_language(client, lang, catalog_lang):
    response = client.get("/api/v1/media/list", params={"lang": lang})
    assert response.status_code == 200
    photos = [
        item for item in response.json() if item["media_type"] == "photo" and item["lang"] is None
    ]
    titles = {item["title"] for item in photos}
    assert titles == PHOTO_ALBUM_NAMES[catalog_lang]
    for item in photos:
        if item["url"] == "/assets/bg-hero.jpg":
            continue
        assert item["alt_text"] == item["title"]
        assert item["caption"] == item["title"]

    english_only = PHOTO_ALBUM_NAMES["en"] - PHOTO_ALBUM_NAMES["ru"]
    russian_only = PHOTO_ALBUM_NAMES["ru"] - PHOTO_ALBUM_NAMES["en"]
    if catalog_lang == "en":
        assert titles.isdisjoint(russian_only)
        assert "Community wall photos" in titles
        assert "Афиши" not in titles
    if catalog_lang == "ru":
        assert titles.isdisjoint(english_only)
        assert "Афиши" in titles
        assert "Community wall photos" not in titles


JULY_2025_GARAGE_PHOTO_URLS = {
    "/assets/gallery/photos/457239293.jpg",
    "/assets/gallery/photos/457239294.jpg",
    "/assets/gallery/photos/457239295.jpg",
    "/assets/gallery/photos/457239296.jpg",
}


@pytest.mark.parametrize("lang", ["en", "en-GB", "ru", "de", "fr"])
def test_july_2025_garage_album_uses_the_club_spelling(client, lang):
    response = client.get("/api/v1/media/list", params={"lang": lang})
    assert response.status_code == 200
    photos = [item for item in response.json() if item["url"] in JULY_2025_GARAGE_PHOTO_URLS]
    assert len(photos) == 4
    for item in photos:
        assert item["title"] == "2025-07-13 ГаражСарай"
        assert item["album_title"] == "2025-07-13 ГаражСарай"
        assert item["caption"] == "2025-07-13 ГаражСарай"
        assert item["alt_text"] == "2025-07-13 ГаражСарай"
    titles = {item["title"] for item in response.json()}
    album_titles = {item.get("album_title") for item in response.json()}
    assert "2025-07-13 GarageSaraille" not in titles
    assert "2025-07-13 GarageSaraille" not in album_titles


def test_july_2025_garage_album_keeps_translated_rows():
    import asyncio

    from sqlmodel import select

    from app.db.session import AsyncSessionLocal
    from app.models import MediaItem, MediaItemTranslation

    async def load_album_rows() -> tuple[str | None, dict[str, str]]:
        async with AsyncSessionLocal() as session:
            result = await session.exec(
                select(MediaItem).where(MediaItem.url == "/assets/gallery/photos/457239293.jpg")
            )
            item = result.first()
            translation_result = await session.exec(
                select(MediaItemTranslation).where(MediaItemTranslation.media_item_id == item.id)
            )
            titles = {row.lang: row.title for row in translation_result.all()}
            return item.album_key, titles

    album_key, titles = asyncio.run(load_album_rows())
    assert album_key == "garagesarai_2025_07_13"
    assert titles == {lang: "2025-07-13 ГаражСарай" for lang in PHOTO_CATALOG_LANGS}


def test_reseed_restores_translated_album_names(client):
    import asyncio

    from sqlmodel import select

    from app.catalog_admin.seed import seed_default_content
    from app.db.session import AsyncSessionLocal
    from app.models import MediaItem, MediaItemTranslation

    async def spoil_album_name() -> None:
        async with AsyncSessionLocal() as session:
            result = await session.exec(
                select(MediaItem).where(MediaItem.url == "/assets/gallery/photos/457239019.jpg")
            )
            item = result.first()
            translation_result = await session.exec(
                select(MediaItemTranslation).where(
                    MediaItemTranslation.media_item_id == item.id,
                    MediaItemTranslation.lang == "ru",
                )
            )
            translation = translation_result.first()
            translation.title = "Community wall photos"
            session.add(translation)
            await session.commit()

    asyncio.run(spoil_album_name())
    spoiled = client.get("/api/v1/media/list", params={"lang": "ru"}).json()
    wall = next(item for item in spoiled if item["source_id"] == "457239019")
    assert wall["title"] == "Community wall photos"

    asyncio.run(seed_default_content())
    restored = client.get("/api/v1/media/list", params={"lang": "ru"}).json()
    wall = next(item for item in restored if item["source_id"] == "457239019")
    assert wall["title"] == "Фотографии стены сообщества"


def test_uploaded_media_path_is_served(client):
    from pathlib import Path

    from app.core.config import settings

    media_root = Path(settings.MEDIA_ROOT)
    media_root.mkdir(parents=True, exist_ok=True)
    sample = media_root / "gallery-check.jpg"
    sample.write_bytes(b"\xff\xd8\xff\xd9")

    response = client.get("/media/gallery-check.jpg")
    assert response.status_code == 200
    assert response.content.startswith(b"\xff\xd8")


def _event_starting(events, start_at: str) -> dict:
    matches = [item for item in events if str(item["start_at"]).startswith(start_at)]
    assert len(matches) == 1
    return matches[0]


def test_december_2026_shows_from_the_vk_wall(client, monkeypatch, admin_headers):
    from datetime import datetime

    from app.show_time import SHOW_TIMEZONE

    monkeypatch.setattr(
        "app.show_time.show_now",
        lambda: datetime(2026, 12, 18, 12, 0, tzinfo=SHOW_TIMEZONE),
    )

    english = client.get("/api/v1/events", params={"lang": "en"})
    russian = client.get("/api/v1/events", params={"lang": "ru"})
    german = client.get("/api/v1/events", params={"lang": "de"})
    french = client.get("/api/v1/events", params={"lang": "fr"})
    assert english.status_code == 200
    assert russian.status_code == 200
    assert german.status_code == 200
    assert french.status_code == 200

    freshness = _event_starting(english.json(), "2026-12-19T19:00:00")
    fest = _event_starting(english.json(), "2026-12-30T18:00:00")
    freshness_ru = _event_starting(russian.json(), "2026-12-19T19:00:00")
    fest_ru = _event_starting(russian.json(), "2026-12-30T18:00:00")
    fest_de = _event_starting(german.json(), "2026-12-30T18:00:00")
    fest_fr = _event_starting(french.json(), "2026-12-30T18:00:00")

    assert freshness["title"] == "D.E.R.F. at Свежесть Фест, day 1"
    assert freshness["venue"] == "Fish Fabrique Craft & Music Bar"
    assert freshness["city"] == "Saint Petersburg"
    assert freshness["ticket_url"] == "https://vk.cc/d0pF1t"
    assert "Pushkinskaya 10Zh" in freshness["description"]
    assert "Алексей Добров" in freshness["description"]
    assert "Андрей Филиппов" in freshness["description"]
    assert "Стас Назаров" in freshness["description"]

    assert freshness_ru["title"] == "D.E.R.F. на «Свежесть Фест», день 1"
    assert freshness_ru["city"] == "Санкт-Петербург"
    assert freshness_ru["ticket_url"] == "https://vk.cc/d0pF1t"
    assert "Пушкинская, 10Ж" in freshness_ru["description"]
    assert "гитара, вокал, песни" in freshness_ru["description"]

    fest_event_url = "https://vk.com/undergroundmetalfest12"
    fest_source_url = "https://vk.com/undergroundmetalfest12"

    assert fest["title"] == "D.E.R.F. at Underground Metal Fest XII"
    assert fest["venue"] == "Ионотека"
    assert fest["city"] == "Saint Petersburg"
    assert fest["ticket_url"] == fest_event_url
    assert fest["source_url"] == fest_source_url
    assert "Ligovsky 50, building 16" in fest["description"]
    assert "синдром навязчивых грёз" in fest["description"]
    assert "Primal Dehumanisation" in fest["description"]
    assert "Strained to Break" in fest["description"]
    assert "Karburator klub" in fest["description"]
    assert "Second Try" in fest["description"]
    assert "500 RUB" in fest["description"]
    assert "400 RUB" in fest["description"]

    assert fest_ru["title"] == "D.E.R.F. на Underground Metal Fest XII"
    assert fest_ru["city"] == "Санкт-Петербург"
    assert fest_ru["ticket_url"] == fest_event_url
    assert fest_ru["source_url"] == fest_source_url
    assert "Лиговский 50, корпус 16" in fest_ru["description"]
    assert "500 рублей" in fest_ru["description"]
    assert "400 рублей" in fest_ru["description"]
    assert "Underground Rock SPB" in fest_ru["description"]

    assert fest_de["title"] == "D.E.R.F. beim Underground Metal Fest XII"
    assert fest_de["venue"] == "Ionoteka"
    assert fest_de["city"] == "Sankt Petersburg"
    assert fest_de["ticket_url"] == fest_event_url
    assert fest_de["source_url"] == fest_source_url
    assert "Ionoteka" in fest_de["description"]
    assert "Sindrom navyazchivyh gryoz" in fest_de["description"]
    assert "Ионотека" not in fest_de["description"]
    assert "синдром навязчивых грёз" not in fest_de["description"]
    assert "Ligowski 50, Gebäude 16" in fest_de["description"]
    assert "500 Rubel" in fest_de["description"]
    assert "400 Rubel" in fest_de["description"]
    assert fest_de["title"] != fest["title"]
    assert fest_de["description"] != fest["description"]

    assert fest_fr["title"] == "D.E.R.F. à l'Underground Metal Fest XII"
    assert fest_fr["venue"] == "Ionoteka"
    assert fest_fr["city"] == "Saint-Pétersbourg"
    assert fest_fr["ticket_url"] == fest_event_url
    assert fest_fr["source_url"] == fest_source_url
    assert "Ionoteka" in fest_fr["description"]
    assert "Sindrom navyazchivyh gryoz" in fest_fr["description"]
    assert "Ионотека" not in fest_fr["description"]
    assert "синдром навязчивых грёз" not in fest_fr["description"]
    assert "Ligovski 50, bâtiment 16" in fest_fr["description"]
    assert "500 roubles" in fest_fr["description"]
    assert "400 roubles" in fest_fr["description"]
    assert fest_fr["title"] != fest["title"]
    assert fest_fr["description"] != fest["description"]

    home = client.get("/api/v1/content/home", params={"lang": "en"})
    home_ru = client.get("/api/v1/content/home", params={"lang": "ru"})
    assert home.status_code == 200
    assert home_ru.status_code == 200
    next_show = home.json()["next_event"]
    assert next_show["title"] == freshness["title"]
    assert next_show["venue"] == freshness["venue"]
    assert next_show["city"] == "Saint Petersburg"
    assert next_show["ticket_url"] == "https://vk.cc/d0pF1t"
    assert str(next_show["start_at"]).startswith("2026-12-19T19:00:00")
    assert home_ru.json()["next_event"]["city"] == "Санкт-Петербург"
    assert home_ru.json()["next_event"]["title"] == freshness_ru["title"]

    before = len(english.json())
    assert client.post("/api/v1/events/bulk-add", headers=admin_headers).status_code == 200
    again = client.get("/api/v1/events", params={"lang": "en"})
    assert len(again.json()) == before


def test_event_translation_place_columns_are_added_when_missing(tmp_path):
    from sqlalchemy import create_engine, inspect, text

    from app.db.session import _ensure_event_translation_place_columns

    engine = create_engine(f"sqlite:///{tmp_path / 'legacy.db'}")
    with engine.begin() as conn:
        conn.execute(
            text(
                "CREATE TABLE eventtranslation ("
                "id INTEGER PRIMARY KEY, event_id INTEGER, lang VARCHAR, "
                "title VARCHAR, description VARCHAR)"
            )
        )
        _ensure_event_translation_place_columns(conn)
        _ensure_event_translation_place_columns(conn)
        columns = {column["name"] for column in inspect(conn).get_columns("eventtranslation")}
    assert "city" in columns
    assert "venue" in columns

    engine = create_engine(f"sqlite:///{tmp_path / 'city-only.db'}")
    with engine.begin() as conn:
        conn.execute(
            text(
                "CREATE TABLE eventtranslation ("
                "id INTEGER PRIMARY KEY, event_id INTEGER, lang VARCHAR, "
                "title VARCHAR, description VARCHAR, city VARCHAR)"
            )
        )
        _ensure_event_translation_place_columns(conn)
        columns = {column["name"] for column in inspect(conn).get_columns("eventtranslation")}
    assert "city" in columns
    assert "venue" in columns


def test_user_email_unique_index_is_added_when_missing(tmp_path):
    from sqlalchemy import create_engine, inspect, text
    from sqlalchemy.exc import IntegrityError

    from app.db.session import _ensure_user_email_unique

    engine = create_engine(f"sqlite:///{tmp_path / 'legacy-user.db'}")
    with engine.begin() as conn:
        conn.execute(
            text('CREATE TABLE "user" (id INTEGER PRIMARY KEY, username VARCHAR, email VARCHAR)')
        )
        conn.execute(text('CREATE INDEX ix_user_email ON "user" (email)'))
        _ensure_user_email_unique(conn)
        _ensure_user_email_unique(conn)
        unique_email = [
            index
            for index in inspect(conn).get_indexes("user")
            if index.get("unique") and index.get("column_names") == ["email"]
        ]
        conn.execute(text('INSERT INTO "user" (username, email) VALUES ("a", "same@example.com")'))
        try:
            conn.execute(
                text('INSERT INTO "user" (username, email) VALUES ("b", "same@example.com")')
            )
            duplicate_rejected = False
        except IntegrityError:
            duplicate_rejected = True
    assert unique_email
    assert duplicate_rejected


def test_bulk_add_events_uses_idempotent_seeding(client, admin_headers):
    before = client.get("/api/v1/events", params={"lang": "en"})
    assert before.status_code == 200
    before_count = len(before.json())
    assert before_count > 0

    first = client.post("/api/v1/events/bulk-add", headers=admin_headers)
    second = client.post("/api/v1/events/bulk-add", headers=admin_headers)
    assert first.status_code == 200
    assert second.status_code == 200

    after = client.get("/api/v1/events", params={"lang": "en"})
    assert after.status_code == 200
    assert len(after.json()) == before_count


def test_settings_endpoint_returns_db_backed_values(client):
    response = client.get("/api/v1/content/settings", params={"lang": "en"})
    assert response.status_code == 200
    values = response.json()["values"]
    assert values["site_name"] == "D.E.R.F."
    assert values["site_title_suffix"] == "Official"
    description = values["site_description"].lower()
    assert "heavy metal" in description
    assert "official band website" in description


def test_settings_endpoint_localizes_description(client):
    response = client.get("/api/v1/content/settings", params={"lang": "ru"})
    assert response.status_code == 200
    values = response.json()["values"]
    description = values["site_description"].lower()
    assert "хэви-метал" in description
    assert "официальный сайт" in description
    assert values["site_title_suffix"] == "Официальный сайт"


def test_catalog_follows_the_requested_language(client):
    german_events = client.get("/api/v1/events", params={"lang": "de"}).json()
    french_events = client.get("/api/v1/events", params={"lang": "fr"}).json()
    english_events = client.get("/api/v1/events", params={"lang": "en-GB"}).json()
    freshness_de = _event_starting(german_events, "2026-12-19T19:00:00")
    freshness_fr = _event_starting(french_events, "2026-12-19T19:00:00")
    freshness_en = _event_starting(english_events, "2026-12-19T19:00:00")

    assert freshness_de["city"] == "Sankt Petersburg"
    assert freshness_de["title"] == "D.E.R.F. beim Свежесть Фест, Tag 1"
    assert freshness_fr["city"] == "Saint-Pétersbourg"
    assert "de la perspective Ligovski" in freshness_fr["description"]
    assert freshness_en["city"] == "Saint Petersburg"
    assert freshness_en["title"] == "D.E.R.F. at Свежесть Фест, day 1"
    assert freshness_en["venue"] == "Fish Fabrique Craft & Music Bar"
    assert freshness_de["venue"] == "Fish Fabrique Craft & Music Bar"
    assert freshness_fr["venue"] == "Fish Fabrique Craft & Music Bar"

    german_by_start = {item["start_at"]: item for item in german_events}
    french_by_start = {item["start_at"]: item for item in french_events}
    assert (
        set(german_by_start)
        == set(french_by_start)
        == {item["start_at"] for item in english_events}
    )
    for english in english_events:
        german = german_by_start[english["start_at"]]
        french = french_by_start[english["start_at"]]
        assert german["title"]
        assert french["title"]
        assert german["title"] != english["title"]
        assert french["title"] != english["title"]
        assert " at " not in german["title"]
        assert " at " not in french["title"]
        assert not german["title"].startswith("Concert by ")
        assert not french["title"].startswith("Concert by ")
        assert german["venue"]
        assert french["venue"]
        assert not any("\u0400" <= char <= "\u04ff" for char in german["venue"])
        assert not any("\u0400" <= char <= "\u04ff" for char in french["venue"])
        if english["venue"] in {"Ионотека", "Страсть Фест"}:
            assert english["venue"] not in german["title"]
            assert english["venue"] not in french["title"]

    russian_press = client.get("/api/v1/content/press", params={"lang": "ru"}).json()
    english_press = client.get("/api/v1/content/press", params={"lang": "en"}).json()
    russian_titles = {item["title"] for item in russian_press}
    english_titles = {item["title"] for item in english_press}
    assert "Тексты песен D.E.R.F." in russian_titles
    assert "D.E.R.F. song lyrics" in english_titles
    assert "Тексты песен D.E.R.F." not in english_titles
    assert "https://www.youtube.com/@D_E_R_F" not in {item["url"] for item in english_press}
    assert "http://www.heavymusic.ru/article/1009/" in {item["url"] for item in english_press}

    hideout_de = next(
        item
        for item in client.get("/api/v1/content/releases", params={"lang": "de"}).json()
        if item["slug"] == "SJMpv"
    )
    hideout_fr = next(
        item
        for item in client.get("/api/v1/content/releases", params={"lang": "fr"}).json()
        if item["slug"] == "SJMpv"
    )
    assert hideout_de["title"] == "Hideout"
    assert hideout_fr["title"] == "Hideout"

    german_settings = client.get("/api/v1/content/settings", params={"lang": "de"}).json()["values"]
    french_settings = client.get("/api/v1/content/settings", params={"lang": "fr"}).json()["values"]
    assert german_settings["site_title_suffix"] == "Offizielle Website"
    assert french_settings["site_title_suffix"] == "Site officiel"

    german_media = client.get("/api/v1/media/list", params={"lang": "de"}).json()
    french_media = client.get("/api/v1/media/list", params={"lang": "fr"}).json()
    assert any(item["url"] == "/assets/bg-hero.jpg" for item in german_media)
    assert any(item["url"] == "/assets/bg-hero.jpg" for item in french_media)


def test_missing_translation_is_not_replaced_by_another_language(client, admin_headers):
    payload = {
        "slug": "english-only-release",
        "external_url": "https://example.com/english-only",
        "lang": "en",
        "title": "English only title",
        "description": "English only description",
        "sort_order": 80,
    }
    created = client.post("/api/v1/content/releases", json=payload, headers=admin_headers)
    assert created.status_code == 200

    german = client.get("/api/v1/content/releases", params={"lang": "de"}).json()
    match = next(item for item in german if item["slug"] == "english-only-release")
    assert match["title"] is None
    assert match["description"] is None

    english = client.get("/api/v1/content/releases", params={"lang": "en"}).json()
    kept = next(item for item in english if item["slug"] == "english-only-release")
    assert kept["title"] == "English only title"
    assert kept["description"] == "English only description"


def test_can_create_release_and_read_back(client, admin_headers):
    payload = {
        "slug": "test-release",
        "external_url": "https://example.com/release",
        "lang": "en",
        "title": "Test Release",
        "description": "Release from test",
        "sort_order": 99,
    }
    created = client.post("/api/v1/content/releases", json=payload, headers=admin_headers)
    assert created.status_code == 200

    releases = client.get("/api/v1/content/releases", params={"lang": "en"})
    assert releases.status_code == 200
    slugs = [item["slug"] for item in releases.json()]
    assert "test-release" in slugs


def test_catalog_writes_require_an_administrator(client, user_headers, admin_headers):
    release = {
        "slug": "closed-release",
        "external_url": "https://example.com/closed",
        "lang": "en",
        "title": "Closed Release",
    }
    upload = {"file": ("photo.jpg", b"fake-jpeg-content", "image/jpeg")}

    assert client.post("/api/v1/content/releases", json=release).status_code == 401
    assert client.post("/api/v1/events/bulk-add").status_code == 401
    assert (
        client.post("/api/v1/media/upload", files=upload, data={"media_type": "photo"}).status_code
        == 401
    )

    assert (
        client.post("/api/v1/content/releases", json=release, headers=user_headers).status_code
        == 403
    )
    assert client.post("/api/v1/events/bulk-add", headers=user_headers).status_code == 403
    assert (
        client.post(
            "/api/v1/media/upload",
            files=upload,
            data={"media_type": "photo"},
            headers=user_headers,
        ).status_code
        == 403
    )

    created = client.post("/api/v1/content/releases", json=release, headers=admin_headers)
    assert created.status_code == 200
    assert created.json()["slug"] == "closed-release"


def _sqlite_path() -> str:
    from app.core.config import settings

    return str(settings.DATABASE_URL).split("///", 1)[1]


def test_corrected_venues_russian_titles_and_imported_vk_shows(client):
    english = client.get("/api/v1/events", params={"lang": "en"}).json()
    russian = client.get("/api/v1/events", params={"lang": "ru"}).json()

    premiere = _event_starting(english, "2024-02-01T19:00:00")
    premiere_ru = _event_starting(russian, "2024-02-01T19:00:00")
    assert premiere["venue"] == "GarazhSaray"
    assert premiere["source_url"] == "https://vk.com/event224271480"
    assert premiere["image_url"] == "/assets/gallery/photos/457239023.jpg"
    assert premiere_ru["city"] == "Санкт-Петербург"
    assert premiere_ru["title"] == "Сольный концерт D.E.R.F. в «ГаражСарае»"

    may_show = _event_starting(english, "2024-05-25T19:00:00")
    may_show_ru = _event_starting(russian, "2024-05-25T19:00:00")
    assert may_show["venue"] == "GarazhSaray"
    assert may_show["source_url"] == "https://vk.com/wall-211531138_93"
    assert may_show["image_url"] == "/assets/gallery/photos/457239054.jpg"
    assert may_show_ru["city"] == "Санкт-Петербург"
    assert may_show_ru["title"] == "Концерт D.E.R.F. в «ГаражСарае»"

    jam_oct_2024 = _event_starting(english, "2024-10-27T19:00:00")
    assert (
        jam_oct_2024["image_url"]
        == "/assets/gallery/photos/jamfest-money-honey-2024-10-27.jpg"
    )
    jam_dec_2024 = _event_starting(english, "2024-12-15T19:30:00")
    assert jam_dec_2024["source_url"] == "https://vk.com/event228434420"
    assert (
        jam_dec_2024["image_url"]
        == "/assets/gallery/photos/derf-money-honey-jamfest-2024-12-15.jpg"
    )

    fish = _event_starting(english, "2024-11-17T19:00:00")
    fish_ru = _event_starting(russian, "2024-11-17T19:00:00")
    assert fish["venue"] == "Fish Fabrique Nouvelle"
    assert fish["source_url"] == "https://vk.com/event228054764"
    assert (
        fish["image_url"]
        == "/assets/gallery/photos/fish-fabrique-nouvelle-2024-11-17-poster.jpg"
    )
    assert fish_ru["city"] == "Санкт-Петербург"
    assert fish_ru["title"] == "Сольный концерт D.E.R.F. в Fish Fabrique Nouvelle"

    venues = {item["venue"] for item in english}
    assert "MoneyHoney" not in venues
    assert "Saint Petersburg" not in venues
    assert "Ionoteka" not in venues
    assert "Fish Fabrique" not in venues
    for start_at in (
        "2024-10-27T19:00:00",
        "2024-12-15T19:30:00",
        "2025-08-24T20:20:00",
        "2025-10-26T20:20:00",
        "2026-01-25T20:00:00",
    ):
        assert _event_starting(english, start_at)["venue"] == "Money Honey"

    january = _event_starting(english, "2026-01-03T18:00:00")
    assert january["venue"] == "Ионотека"
    december_fest = _event_starting(english, "2025-12-04T18:30:00")
    assert december_fest["venue"] == "Ионотека"
    assert december_fest["source_url"] == "https://vk.com/club233948786"
    assert (
        december_fest["image_url"]
        == "/assets/gallery/photos/underground-metal-fest-iv-2025-12-04.jpg"
    )

    assert (
        january["image_url"]
        == "/assets/gallery/photos/underground-rock-spb-fest-2026-01-03.jpg"
    )

    jam_jan_2026 = _event_starting(english, "2026-01-25T20:00:00")
    assert (
        jam_jan_2026["image_url"]
        == "/assets/gallery/photos/jamfest-money-honey-2026-01-25.jpg"
    )

    garage_july = _event_starting(english, "2025-07-13T19:00:00")
    assert garage_july["venue"] == "GarazhSaray"
    assert garage_july["source_url"] == "https://vk.com/event231463763"
    assert (
        garage_july["image_url"]
        == "/assets/gallery/photos/derf-garazhsaray-2025-07-13.jpg"
    )

    money_august = _event_starting(english, "2025-08-24T20:20:00")
    assert money_august["venue"] == "Money Honey"
    assert money_august["source_url"] == "https://vk.com/club232265087"
    assert money_august["image_url"] == "/assets/gallery/photos/457239309.jpg"

    umlaut_fest = _event_starting(english, "2025-10-01T18:00:00")
    assert umlaut_fest["source_url"] == "https://vk.com/event232663012"
    assert (
        umlaut_fest["image_url"]
        == "/assets/gallery/photos/underground-metal-fest-iii-derf-2025-10-01.jpg"
    )

    jam_oct_2025 = _event_starting(english, "2025-10-26T20:20:00")
    assert jam_oct_2025["source_url"] == "https://vk.com/club233409247"
    assert jam_oct_2025["image_url"] == "/assets/gallery/photos/jamfest-money-honey-2025-10-26.jpg"

    rock_mar_2026 = _event_starting(english, "2026-03-26T18:00:00")
    assert rock_mar_2026["source_url"] == "https://vk.com/event236987409"
    assert (
        rock_mar_2026["image_url"]
        == "/assets/gallery/photos/underground-rock-spb-fest-3-2026-03-26.jpg"
    )

    umf_xi = _event_starting(english, "2026-11-15T19:00:00")
    assert umf_xi["source_url"] == "https://vk.com/undergroundmetalfest11"
    assert (
        umf_xi["image_url"]
        == "/assets/gallery/photos/underground-metal-fest-xi-2026-11-15.jpg"
    )

    imported = {
        "2026-05-01T18:00:00": ("Ионотека", "https://vk.com/undergroundmetalfest6"),
        "2026-07-19T19:00:00": ("GarazhSaray", "https://vk.com/club227850736"),
        "2026-08-21T17:00:00": ("Страсть Фест", "https://vk.com/club238302434"),
    }
    for start_at, (venue, source_url) in imported.items():
        event = _event_starting(english, start_at)
        event_ru = _event_starting(russian, start_at)
        assert event["venue"] == venue
        assert event["source_url"] == source_url
        assert event_ru["city"] == "Санкт-Петербург"
        assert event_ru["title"]

    strast = _event_starting(english, "2026-08-21T17:00:00")
    assert strast["image_url"] == "/assets/gallery/photos/strastfest-2026-08-21.jpg"

    starts = [item["start_at"] for item in english]
    assert not any(str(start).startswith("2020-10-27") for start in starts)
    assert not any(str(start).startswith("2026-06-21") for start in starts)
    svezhest = _event_starting(english, "2026-12-19T19:00:00")
    assert svezhest["ticket_url"] == "https://vk.cc/d0pF1t"
    assert svezhest["source_url"] == "https://vk.com/club240499961"
    assert svezhest["image_url"] == "/assets/gallery/photos/457239546.jpg"
    assert _event_starting(english, "2026-12-30T18:00:00")["venue"] == "Ионотека"

    wolfram = _event_starting(english, "2026-07-19T19:00:00")
    assert wolfram["title"] == "D.E.R.F. at Wolfram Fest"
    assert wolfram["image_url"] == "/assets/gallery/photos/457239508.jpg"


def test_reseed_moves_a_concert_when_its_seed_date_changes(client, admin_headers):
    import sqlite3

    connection = sqlite3.connect(_sqlite_path())
    try:
        connection.execute(
            "UPDATE event SET start_at = ? WHERE source_url = ?",
            ("2026-05-30 19:00:00", "https://vk.com/club227850736"),
        )
        connection.commit()
    finally:
        connection.close()

    stale_events = client.get("/api/v1/events", params={"lang": "en"}).json()
    assert (
        _event_starting(stale_events, "2026-05-30T19:00:00")["title"] == "D.E.R.F. at Wolfram Fest"
    )

    assert client.post("/api/v1/events/bulk-add", headers=admin_headers).status_code == 200
    events = client.get("/api/v1/events", params={"lang": "en"}).json()
    wolfram = _event_starting(events, "2026-07-19T19:00:00")
    assert wolfram["title"] == "D.E.R.F. at Wolfram Fest"
    assert wolfram["image_url"] == "/assets/gallery/photos/457239508.jpg"
    assert not any(
        str(item["start_at"]).startswith("2026-05-30") and "Wolfram" in item["title"]
        for item in events
    )


def test_reseed_updates_the_existing_concert_instead_of_inserting_a_duplicate(
    client, admin_headers
):
    import sqlite3

    connection = sqlite3.connect(_sqlite_path())
    try:
        connection.execute(
            "UPDATE event SET title = ?, venue = ?, city = ? WHERE start_at LIKE ?",
            ("Concert by D.E.R.F.", "Saint Petersburg", "Saint Petersburg", "2024-02-01%"),
        )
        connection.execute(
            "UPDATE eventtranslation SET title = ?, venue = ?, city = ? WHERE event_id = ("
            "SELECT id FROM event WHERE start_at LIKE ?) AND lang = ?",
            ("Concert by D.E.R.F.", "Saint Petersburg", None, "2024-02-01%", "en"),
        )
        connection.commit()
        before = connection.execute("SELECT COUNT(*) FROM event").fetchone()[0]
    finally:
        connection.close()

    stale = _event_starting(
        client.get("/api/v1/events", params={"lang": "en"}).json(), "2024-02-01T19:00:00"
    )
    assert stale["venue"] == "Saint Petersburg"

    assert client.post("/api/v1/events/bulk-add", headers=admin_headers).status_code == 200
    events = client.get("/api/v1/events", params={"lang": "en"}).json()
    restored = _event_starting(events, "2024-02-01T19:00:00")
    assert restored["venue"] == "GarazhSaray"
    assert restored["title"] == "Concert by D.E.R.F. at GarazhSaray"
    assert len(events) == before


def test_reseed_removes_a_same_day_duplicate_concert(client, admin_headers):
    import sqlite3

    connection = sqlite3.connect(_sqlite_path())
    try:
        connection.execute(
            "INSERT INTO event (title, venue, city, start_at, is_cancelled) VALUES (?, ?, ?, ?, 0)",
            ("Duplicate premiere", "Saint Petersburg", "Saint Petersburg", "2024-02-01 19:00:00"),
        )
        connection.commit()
        duplicated = connection.execute(
            "SELECT COUNT(*) FROM event WHERE start_at LIKE ?",
            ("2024-02-01%",),
        ).fetchone()[0]
    finally:
        connection.close()
    assert duplicated == 2

    assert client.post("/api/v1/events/bulk-add", headers=admin_headers).status_code == 200
    events = client.get("/api/v1/events", params={"lang": "en"}).json()
    matches = [item for item in events if str(item["start_at"]).startswith("2024-02-01")]
    assert len(matches) == 1
    assert matches[0]["venue"] == "GarazhSaray"


def test_home_has_no_upcoming_after_last_december_2026_gig(client, monkeypatch):
    from datetime import datetime

    from app.show_time import SHOW_TIMEZONE

    monkeypatch.setattr(
        "app.show_time.show_now",
        lambda: datetime(2026, 12, 31, 12, 0, tzinfo=SHOW_TIMEZONE),
    )
    home = client.get("/api/v1/content/home", params={"lang": "en"}).json()
    assert home["next_event"] is None
    assert home["upcoming_events"] == []


def test_home_next_show_uses_saint_petersburg_time(client, monkeypatch):
    from datetime import datetime

    from app.show_time import SHOW_TIMEZONE

    monkeypatch.setattr(
        "app.show_time.show_now",
        lambda: datetime(2026, 12, 19, 20, 0, tzinfo=SHOW_TIMEZONE),
    )
    next_show = client.get("/api/v1/content/home", params={"lang": "en"}).json()["next_event"]
    next_show_ru = client.get("/api/v1/content/home", params={"lang": "ru"}).json()["next_event"]
    next_show_de = client.get("/api/v1/content/home", params={"lang": "de"}).json()["next_event"]
    next_show_fr = client.get("/api/v1/content/home", params={"lang": "fr"}).json()["next_event"]
    assert next_show["title"] == "D.E.R.F. at New Year Gig"
    assert str(next_show["start_at"]).startswith("2026-12-27T19:00:00")
    assert next_show["ticket_url"] == "tel:+79992345633"
    assert next_show["source_url"] == "https://vk.com/wall-159982574_11616"
    assert "500 RUB" in next_show["description"]
    assert next_show_ru["title"] == "D.E.R.F. на New Year Gig"
    assert "500 ₽" in next_show_ru["description"]
    assert next_show["venue"] == "GarazhSaray"
    assert next_show_de["title"] == "D.E.R.F. beim New Year Gig"
    assert next_show_de["venue"] == "GarazhSaray"
    assert next_show_fr["title"] == "D.E.R.F. au New Year Gig"
    assert next_show_fr["venue"] == "GarazhSaray"

    home = client.get("/api/v1/content/home", params={"lang": "en"}).json()
    assert len(home["upcoming_events"]) >= 2
    assert str(home["upcoming_events"][1]["start_at"]).startswith("2026-12-30T18:00:00")


def test_december_30_concert_uses_the_festival_poster(client, monkeypatch, admin_headers):
    """Issue #105: the 30 December card uses the Fest XII poster, not the 2025 live photo."""
    import sqlite3
    from datetime import datetime

    from app.show_time import SHOW_TIMEZONE

    poster = "/assets/gallery/photos/underground-metal-fest-xii.jpg"
    live_photo = "/assets/gallery/photos/457239375.jpg"

    fest = _event_starting(
        client.get("/api/v1/events", params={"lang": "en"}).json(), "2026-12-30T18:00:00"
    )
    fest_ru = _event_starting(
        client.get("/api/v1/events", params={"lang": "ru"}).json(), "2026-12-30T18:00:00"
    )
    assert fest["image_url"] == poster
    assert fest_ru["image_url"] == poster
    _assert_local_image(fest["image_url"])

    monkeypatch.setattr(
        "app.show_time.show_now",
        lambda: datetime(2026, 12, 19, 20, 0, tzinfo=SHOW_TIMEZONE),
    )
    next_show = client.get("/api/v1/content/home", params={"lang": "en"}).json()["next_event"]
    assert str(next_show["start_at"]).startswith("2026-12-27T19:00:00")
    garage_poster = "/assets/gallery/photos/new-year-gig-garagesaray-2026.jpg"
    assert next_show["image_url"] == garage_poster
    second = client.get("/api/v1/content/home", params={"lang": "en"}).json()["upcoming_events"][1]
    assert str(second["start_at"]).startswith("2026-12-30T18:00:00")
    assert second["image_url"] == poster

    live_rows = [
        item
        for item in client.get("/api/v1/media/list", params={"lang": "en"}).json()
        if item.get("source_id") == "457239375"
    ]
    assert len(live_rows) == 1
    assert live_rows[0]["url"] == live_photo
    assert live_rows[0]["title"] == "Underground Metal Fest III (2025-10-01)"

    connection = sqlite3.connect(_sqlite_path())
    try:
        connection.execute(
            "UPDATE event SET image_url = ? WHERE start_at LIKE ?",
            (live_photo, "2026-12-30%"),
        )
        connection.commit()
    finally:
        connection.close()

    spoiled = _event_starting(
        client.get("/api/v1/events", params={"lang": "en"}).json(), "2026-12-30T18:00:00"
    )
    assert spoiled["image_url"] == live_photo
    assert client.post("/api/v1/events/bulk-add", headers=admin_headers).status_code == 200
    restored = _event_starting(
        client.get("/api/v1/events", params={"lang": "en"}).json(), "2026-12-30T18:00:00"
    )
    assert restored["image_url"] == poster


def test_cancelled_show_is_not_the_next_show(client, monkeypatch, admin_headers):
    import sqlite3
    from datetime import datetime

    from app.show_time import SHOW_TIMEZONE

    monkeypatch.setattr(
        "app.show_time.show_now",
        lambda: datetime(2026, 12, 18, 12, 0, tzinfo=SHOW_TIMEZONE),
    )
    connection = sqlite3.connect(_sqlite_path())
    try:
        connection.execute(
            "UPDATE event SET is_cancelled = 1 WHERE start_at LIKE ?",
            ("2026-12-19%",),
        )
        connection.commit()
    finally:
        connection.close()

    try:
        cancelled = _event_starting(
            client.get("/api/v1/events", params={"lang": "en"}).json(), "2026-12-19T19:00:00"
        )
        assert cancelled["is_cancelled"] is True
        next_show = client.get("/api/v1/content/home", params={"lang": "en"}).json()["next_event"]
        assert str(next_show["start_at"]).startswith("2026-12-27T19:00:00")
        assert client.post("/api/v1/events/bulk-add", headers=admin_headers).status_code == 200
        still_cancelled = _event_starting(
            client.get("/api/v1/events", params={"lang": "en"}).json(),
            "2026-12-19T19:00:00",
        )
        assert still_cancelled["is_cancelled"] is True
    finally:
        connection = sqlite3.connect(_sqlite_path())
        try:
            connection.execute(
                "UPDATE event SET is_cancelled = 0 WHERE start_at LIKE ?",
                ("2026-12-19%",),
            )
            connection.commit()
        finally:
            connection.close()


def _press_by_url(items, url: str) -> dict:
    matches = [item for item in items if item["url"] == url]
    assert len(matches) == 1
    return matches[0]


def test_press_lists_published_interviews_and_articles_in_both_languages(client):
    english = client.get("/api/v1/content/press", params={"lang": "en"})
    russian = client.get("/api/v1/content/press", params={"lang": "ru"})
    assert english.status_code == 200
    assert russian.status_code == 200

    english_items = english.json()
    russian_items = russian.json()
    urls = {item["url"] for item in english_items}
    assert urls == {
        "https://vk.com/@derfmusic-blagodarnosti-post-1",
        "https://vk.com/@derfmusic-teksty-pesen-derf",
        "https://muzsmi.ru/2024/12/18/gruppa-d-e-r-f-4-yazika-i-1-cel-na-troix/",
        "http://www.heavymusic.ru/article/1009/",
        "https://vk.com/@derfmusic-o-zapisi-nastoyaschego-rokametala",
    }
    assert "https://www.youtube.com/@D_E_R_F" not in urls
    assert "https://vkvideo.ru/@derfmusic/all" not in urls
    assert all(item["kind"] != "video_archive" for item in english_items)
    assert all(item["published_at"] for item in english_items)

    heavymusic = _press_by_url(english_items, "http://www.heavymusic.ru/article/1009/")
    heavymusic_ru = _press_by_url(russian_items, "http://www.heavymusic.ru/article/1009/")
    assert heavymusic["kind"] == "interview"
    assert heavymusic["source"] == "HeavyMusic.ru"
    assert heavymusic["published_at"].startswith("2024-12-12")
    assert heavymusic["title"] == "There is room for everyone!"
    assert heavymusic_ru["title"] == "«Пространства хватит на всех!»"

    muzsmi = _press_by_url(
        english_items, "https://muzsmi.ru/2024/12/18/gruppa-d-e-r-f-4-yazika-i-1-cel-na-troix/"
    )
    muzsmi_ru = _press_by_url(
        russian_items, "https://muzsmi.ru/2024/12/18/gruppa-d-e-r-f-4-yazika-i-1-cel-na-troix/"
    )
    assert muzsmi["kind"] == "interview"
    assert muzsmi["source"] == "MUZSMI"
    assert muzsmi["published_at"].startswith("2024-12-18")
    dash = "\u2013"
    assert muzsmi["title"] == f"D.E.R.F. {dash} 4 languages and 1 goal for three"
    assert muzsmi_ru["title"] == f"Группа D.E.R.F. {dash} 4 языка и 1 цель на троих"

    lyrics = _press_by_url(english_items, "https://vk.com/@derfmusic-teksty-pesen-derf")
    lyrics_ru = _press_by_url(russian_items, "https://vk.com/@derfmusic-teksty-pesen-derf")
    assert lyrics["published_at"].startswith("2025-07-17")
    assert lyrics["title"] == "D.E.R.F. song lyrics"
    assert lyrics_ru["title"] == "Тексты песен D.E.R.F."

    recording = _press_by_url(
        russian_items, "https://vk.com/@derfmusic-o-zapisi-nastoyaschego-rokametala"
    )
    recording_en = _press_by_url(
        english_items, "https://vk.com/@derfmusic-o-zapisi-nastoyaschego-rokametala"
    )
    assert recording["published_at"].startswith("2024-12-02")
    assert recording["title"].endswith("рока/метала")
    assert "\u0437\u0430\u043f\u0438\u0441\u0438" in recording["title"]
    assert recording_en["title"] == 'On recording "real" rock/metal'

    credits_press = _press_by_url(english_items, "https://vk.com/@derfmusic-blagodarnosti-post-1")
    credits_press_ru = _press_by_url(
        russian_items, "https://vk.com/@derfmusic-blagodarnosti-post-1"
    )
    assert credits_press["published_at"].startswith("2025-09-22")
    assert credits_press["title"] == "Credits post No. 1"
    assert credits_press_ru["title"] == "Благодарности пост №1"

    links = client.get("/api/v1/content/links")
    link_urls = {item["url"] for item in links.json()}
    assert "https://www.youtube.com/@D_E_R_F" in link_urls
    assert "https://vkvideo.ru/@derfmusic/all" in link_urls


def test_seed_fills_missing_press_language_and_drops_video_archives(client):
    import asyncio

    from sqlmodel import select

    from app.catalog_admin.seed import seed_default_content
    from app.db.session import AsyncSessionLocal
    from app.models import PressItem, PressItemTranslation

    async def plant_legacy_rows() -> None:
        async with AsyncSessionLocal() as session:
            session.add(
                PressItem(
                    url="https://www.youtube.com/@D_E_R_F",
                    title="YouTube channel",
                    kind="video_archive",
                    source="YouTube",
                )
            )
            interview = (
                await session.exec(
                    select(PressItem).where(
                        PressItem.url == "http://www.heavymusic.ru/article/1009/"
                    )
                )
            ).first()
            russian = await session.exec(
                select(PressItemTranslation).where(
                    PressItemTranslation.press_item_id == interview.id,
                    PressItemTranslation.lang == "ru",
                )
            )
            row = russian.first()
            if row:
                await session.delete(row)
                await session.commit()

    asyncio.run(plant_legacy_rows())
    asyncio.run(seed_default_content())

    english = client.get("/api/v1/content/press", params={"lang": "en"}).json()
    russian = client.get("/api/v1/content/press", params={"lang": "ru"}).json()
    urls = {item["url"] for item in english}
    assert "https://www.youtube.com/@D_E_R_F" not in urls
    restored = _press_by_url(russian, "http://www.heavymusic.ru/article/1009/")
    assert restored["title"] == "«Пространства хватит на всех!»"

    before = len(english)
    asyncio.run(seed_default_content())
    again = client.get("/api/v1/content/press", params={"lang": "en"}).json()
    assert len(again) == before


def test_studio_songs_carry_public_recording_credits(client):
    english_songs = {
        item["slug"]: item
        for item in client.get("/api/v1/content/songs", params={"lang": "en"}).json()
    }
    russian_songs = {
        item["slug"]: item
        for item in client.get("/api/v1/content/songs", params={"lang": "ru"}).json()
    }
    german_songs = {
        item["slug"]: item
        for item in client.get("/api/v1/content/songs", params={"lang": "de"}).json()
    }
    french_songs = {
        item["slug"]: item
        for item in client.get("/api/v1/content/songs", params={"lang": "fr"}).json()
    }
    assert "Captain Drake recording studio" in english_songs["hideout"]["recording_credit"]
    assert "Студия" not in english_songs["vollstandig"]["recording_credit"]
    assert "Даша Никулина" in russian_songs["hideout"]["recording_credit"]
    assert "Студия звукозаписи" in russian_songs["vollstandig"]["recording_credit"]
    assert "Dasha Nikulina" not in russian_songs["hideout"]["recording_credit"]
    assert "Tonstudio Captain Drake" in german_songs["hideout"]["recording_credit"]
    assert "Студия" not in german_songs["vollstandig"]["recording_credit"]
    assert "le studio Captain Drake" in french_songs["hideout"]["recording_credit"]
    assert "Студия" not in french_songs["vollstandig"]["recording_credit"]
    assert english_songs["vampir"]["recording_credit"] is None
    assert russian_songs["lovets"]["recording_credit"] is None
    assert german_songs["das-licht"]["recording_credit"] is None


def test_releases_carry_public_credits(client):
    english_releases = client.get("/api/v1/content/releases", params={"lang": "en"}).json()
    russian_releases = client.get("/api/v1/content/releases", params={"lang": "ru"}).json()
    titles_en = {item["slug"]: item for item in english_releases}
    titles_ru = {item["slug"]: item for item in russian_releases}
    assert titles_en["UXd3W"]["title"] == "Vollständig"
    assert titles_en["SJMpv"]["title"] == "Hideout"
    assert "Captain Drake" in titles_en["UXd3W"]["description"]
    assert "Dasha Nikulina" in titles_en["SJMpv"]["description"]
    assert "Captain Drake" in titles_ru["UXd3W"]["description"]
    assert "Даша Никулина" in titles_ru["SJMpv"]["description"]

    english_media = client.get("/api/v1/media/list", params={"lang": "en"}).json()
    russian_media = client.get("/api/v1/media/list", params={"lang": "ru"}).json()
    german_media = client.get("/api/v1/media/list", params={"lang": "de"}).json()
    french_media = client.get("/api/v1/media/list", params={"lang": "fr"}).json()
    english_videos = {item["url"]: item for item in english_media if item["media_type"] == "video"}
    russian_videos = {item["url"]: item for item in russian_media if item["media_type"] == "video"}
    german_videos = {item["url"]: item for item in german_media if item["media_type"] == "video"}
    french_videos = {item["url"]: item for item in french_media if item["media_type"] == "video"}
    schmerz = "https://vkvideo.ru/video-211531138_456239124"
    save_your_life = "https://vkvideo.ru/video-211531138_456239119"
    hideout_money_honey = "https://vkvideo.ru/video-211531138_456239126"
    assert schmerz in english_videos
    assert save_your_life in english_videos
    assert schmerz in russian_videos
    assert save_your_life in russian_videos
    assert "Pavel Fominenko" in english_videos[schmerz]["caption"]
    assert "Viktor Levchenko" in english_videos[schmerz]["caption"]
    assert "Viktor Levchenko" in english_videos[save_your_life]["caption"]
    assert "Павел Фоминенко" not in english_videos[schmerz]["caption"]
    assert "Виктор Левченко" not in english_videos[save_your_life]["caption"]
    assert "Павел Фоминенко" in russian_videos[schmerz]["caption"]
    assert "Виктор Левченко" in russian_videos[save_your_life]["caption"]
    assert "Pavel Fominenko" not in russian_videos[schmerz]["caption"]
    assert "Gefilmt von Pavel Fominenko" in german_videos[schmerz]["caption"]
    assert "Filmé par Pavel Fominenko" in french_videos[schmerz]["caption"]
    assert "Gemischt von Viktor Levchenko" in german_videos[save_your_life]["caption"]
    assert "Mixé par Viktor Levchenko" in french_videos[save_your_life]["caption"]
    assert "Viktor Levchenko" not in russian_videos[save_your_life]["caption"]
    assert "Pavel Fominenko" not in english_videos[hideout_money_honey]["caption"]
    untranslated = {
        item["url"]: item
        for item in client.get("/api/v1/media/list").json()
        if item["media_type"] == "video"
    }
    assert untranslated[schmerz]["caption"] == english_videos[schmerz]["caption"]
    assert english_videos[schmerz]["is_featured"] is False
    assert english_videos[save_your_life]["is_featured"] is False

    photoshoot = [item for item in russian_media if item.get("source_id") == "457239542"]
    assert len(photoshoot) == 1
    assert photoshoot[0]["title"] == "D.E.R.F."
    assert "Вещёво" not in (photoshoot[0].get("title") or "")
    assert "Вещёво" not in (photoshoot[0].get("caption") or "")
    assert "Вещёво" not in (photoshoot[0].get("alt_text") or "")
    assert photoshoot[0]["url"] == "/assets/gallery/photos/457239542.jpg"


CONCERT_POSTER_SOURCE_IDS = frozenset(
    {
        "457239023",
        "457239054",
        "457239157",
        "457239160",
        "457239309",
        "457239482",
        "457239484",
        "457239485",
        "457239490",
        "457239503",
        "457239505",
        "457239506",
        "457239507",
        "457239508",
        "457239510",
        "457239536",
        "457239546",
    }
)


def test_garage_concert_photos_are_not_in_the_posters_album(client):
    """Live GarazhSaray photos must not stay in the Posters album after poster-id corrections."""
    items = client.get("/api/v1/media/list", params={"lang": "en"}).json()
    by_source = {
        item["source_id"]: item
        for item in items
        if item.get("media_type") == "photo" and item.get("source_id")
    }
    may_photo = by_source["457239079"]
    assert may_photo["title"] == "GarageSarai concert 25.05.2024"
    premiere_photo = by_source["457239123"]
    assert premiere_photo["title"] == "GarageSarai concert 01.02.2024"


def test_concert_posters_use_posters_album_not_community_wall(client):
    """Issue #31: VK concert posters belong in the Афиши album, not Community wall photos."""
    for lang, album_label in (("en", "Posters"), ("ru", "Афиши")):
        items = client.get("/api/v1/media/list", params={"lang": lang}).json()
        by_source = {
            item["source_id"]: item
            for item in items
            if item["media_type"] == "photo" and item.get("source_id")
        }
        for source_id in CONCERT_POSTER_SOURCE_IDS:
            assert source_id in by_source, (lang, source_id)
            poster = by_source[source_id]
            assert poster["title"] == album_label
            assert poster["alt_text"] == album_label
            assert poster["caption"] == album_label
            assert poster["title"] != "Community wall photos"
        by_url = {
            item["url"]: item
            for item in items
            if item["media_type"] == "photo"
        }
        assert (
            by_url["/assets/gallery/photos/derf-money-honey-jamfest-2024-12-15.jpg"]["title"]
            == album_label
        )


def _assert_local_image(image_url: str) -> None:
    from pathlib import Path

    public_root = Path(__file__).resolve().parents[2] / "frontend" / "public"
    assert image_url
    assert image_url.startswith("/assets/")
    assert (public_root / image_url.lstrip("/")).is_file(), image_url


def test_seeded_events_songs_and_press_return_local_image_urls(client):
    events = client.get("/api/v1/events", params={"lang": "en"}).json()
    songs = client.get("/api/v1/content/songs").json()
    press_items = client.get("/api/v1/content/press", params={"lang": "en"}).json()
    home = client.get("/api/v1/content/home", params={"lang": "en"}).json()

    assert events
    assert songs
    assert press_items
    for event in events:
        _assert_local_image(event["image_url"])
    for song in songs:
        _assert_local_image(song["image_url"])
        assert song["image_url"].startswith("/assets/gallery/videos/")
    for item in press_items:
        _assert_local_image(item["image_url"])
        assert item["image_url"].startswith("/assets/press/")

    umf_xi_event = _event_starting(events, "2026-11-15T19:00:00")
    assert umf_xi_event["image_url"].startswith("/assets/gallery/photos/")
    premiere = _event_starting(events, "2024-02-01T19:00:00")
    assert premiere["image_url"].startswith("/assets/gallery/photos/")

    if home["next_event"] is not None:
        _assert_local_image(home["next_event"]["image_url"])
    for item in home["press_items"]:
        _assert_local_image(item["image_url"])


def test_catalog_image_url_columns_are_added_when_missing(tmp_path):
    from sqlalchemy import create_engine, inspect, text

    from app.db.session import _ensure_catalog_image_url_columns

    engine = create_engine(f"sqlite:///{tmp_path / 'legacy-images.db'}")
    with engine.begin() as conn:
        conn.execute(text("CREATE TABLE event (id INTEGER PRIMARY KEY, title VARCHAR)"))
        conn.execute(text("CREATE TABLE song (id INTEGER PRIMARY KEY, slug VARCHAR)"))
        conn.execute(text("CREATE TABLE pressitem (id INTEGER PRIMARY KEY, url VARCHAR)"))
        _ensure_catalog_image_url_columns(conn)
        _ensure_catalog_image_url_columns(conn)
        for table_name in ("event", "song", "pressitem"):
            columns = {column["name"] for column in inspect(conn).get_columns(table_name)}
            assert "image_url" in columns


def test_song_lyrics_column_is_added_when_missing(tmp_path):
    from sqlalchemy import create_engine, inspect, text

    from app.db.session import _ensure_song_lyrics_column

    engine = create_engine(f"sqlite:///{tmp_path / 'legacy-lyrics.db'}")
    with engine.begin() as conn:
        conn.execute(text("CREATE TABLE song (id INTEGER PRIMARY KEY, slug VARCHAR)"))
        _ensure_song_lyrics_column(conn)
        _ensure_song_lyrics_column(conn)
        columns = {column["name"] for column in inspect(conn).get_columns("song")}
        assert "lyrics" in columns
