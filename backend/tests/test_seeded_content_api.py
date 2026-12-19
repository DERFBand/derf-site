from __future__ import annotations


def test_engine_uses_the_sqlite_url_set_before_import():
    from app.db.session import engine

    assert str(engine.url).startswith("sqlite+aiosqlite:///")


def test_home_content_includes_seeded_db_data(client):
    response = client.get("/api/v1/content/home", params={"lang": "en"})
    assert response.status_code == 200
    data = response.json()

    assert data["latest_release"] is not None
    assert data["latest_release"]["title"] == "Vollständig"
    assert len(data["press_items"]) > 0
    assert len(data["site_links"]) > 0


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
    assert vollstandig["cover_url"].endswith("7429ee4b-6311-c55c-e8b7-e87a6975f808/cover.jpg/500x500bb.jpg")
    assert hideout["cover_url"].endswith("6cfb325b-4913-3dfe-abff-01232daa3d5e/cover.png/500x500bb.jpg")
    assert str(vollstandig["release_date"]).startswith("2025-08-15")
    assert str(hideout["release_date"]).startswith("2024-02-02")
    assert releases[0]["title"] == "Vollständig"
    assert releases[0]["slug"] == "UXd3W"

    russian = client.get("/api/v1/content/releases", params={"lang": "ru"})
    assert russian.status_code == 200
    russian_rows = russian.json()
    assert _release_by_slug(russian_rows, "UXd3W")["title"] == "Vollständig"
    assert _release_by_slug(russian_rows, "SJMpv")["title"] == "Hideout"
    assert russian_rows[0]["title"] == "Vollständig"


def test_reseed_corrects_an_existing_release_row(client):
    import asyncio

    from sqlmodel import select

    from app.crud import seed_default_content
    from app.db.session import AsyncSessionLocal
    from app.models import Release, ReleaseTranslation

    async def spoil_seeded_release() -> None:
        async with AsyncSessionLocal() as session:
            result = await session.exec(select(Release).where(Release.slug == "UXd3W"))
            release = result.first()
            release.cover_url = None
            release.release_date = None
            session.add(release)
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
            hideout_tr = await session.exec(
                select(ReleaseTranslation).where(
                    ReleaseTranslation.release_id == hideout.id,
                    ReleaseTranslation.lang == "en",
                )
            )
            hideout_translation = hideout_tr.first()
            hideout_translation.title = "D.E.R.F. -- Hideout"
            session.add(hideout_translation)
            session.add(
                ReleaseTranslation(
                    release_id=hideout.id,
                    lang="ru",
                    title="D.E.R.F. -- Hideout",
                )
            )
            await session.commit()

    asyncio.run(spoil_seeded_release())
    spoiled = client.get("/api/v1/content/releases", params={"lang": "en"}).json()
    assert _release_by_slug(spoiled, "UXd3W")["title"] is None
    assert _release_by_slug(spoiled, "SJMpv")["title"] == "D.E.R.F. -- Hideout"
    spoiled_ru = client.get("/api/v1/content/releases", params={"lang": "ru"}).json()
    assert _release_by_slug(spoiled_ru, "SJMpv")["title"] == "D.E.R.F. -- Hideout"

    asyncio.run(seed_default_content())
    repaired_rows = client.get("/api/v1/content/releases", params={"lang": "en"}).json()
    repaired = _release_by_slug(repaired_rows, "UXd3W")
    repaired_hideout = _release_by_slug(repaired_rows, "SJMpv")
    assert repaired["title"] == "Vollständig"
    assert repaired["cover_url"]
    assert str(repaired["release_date"]).startswith("2025-08-15")
    assert repaired_hideout["title"] == "Hideout"
    repaired_ru = client.get("/api/v1/content/releases", params={"lang": "ru"}).json()
    assert _release_by_slug(repaired_ru, "UXd3W")["title"] == "Vollständig"
    assert _release_by_slug(repaired_ru, "SJMpv")["title"] == "Hideout"


def test_song_catalogue_lists_published_titles_without_lyrics(client):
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
    assert "Captain Drake" in by_title["Vollständig"]["recording_credit"]
    assert by_title["Ловец"]["is_live"] is True
    assert by_title["The Flood"]["is_live"] is True
    assert by_title["Hideout"]["is_live"] is False
    for song in songs:
        assert "lyrics" not in song
        assert song["source_url"]
        if song["is_live"]:
            assert song["source_url"] == "https://vkvideo.ru/@derfmusic/all"
        else:
            assert song["source_url"] == "https://vk.com/@derfmusic-teksty-pesen-derf"


def test_links_endpoint_returns_seeded_links(client):
    response = client.get("/api/v1/content/links")
    assert response.status_code == 200
    links = response.json()
    assert len(links) >= 4

    keys = {item["key"] for item in links}
    assert {"vk", "youtube", "vk-video", "bandlink"}.issubset(keys)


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


def _event_starting(events, start_at: str) -> dict:
    matches = [item for item in events if str(item["start_at"]).startswith(start_at)]
    assert len(matches) == 1
    return matches[0]


def test_december_2026_shows_from_the_vk_wall(client, monkeypatch):
    from datetime import datetime

    import app.api.v1.content as content_api

    class FrozenDateTime(datetime):
        @classmethod
        def utcnow(cls):
            return cls(2026, 12, 18, 12, 0, 0)

    monkeypatch.setattr(content_api, "datetime", FrozenDateTime)

    english = client.get("/api/v1/events", params={"lang": "en"})
    russian = client.get("/api/v1/events", params={"lang": "ru"})
    assert english.status_code == 200
    assert russian.status_code == 200

    freshness = _event_starting(english.json(), "2026-12-19T19:00:00")
    fest = _event_starting(english.json(), "2026-12-30T18:00:00")
    freshness_ru = _event_starting(russian.json(), "2026-12-19T19:00:00")
    fest_ru = _event_starting(russian.json(), "2026-12-30T18:00:00")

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

    assert fest["title"] == "D.E.R.F. at Underground Metal Fest XII"
    assert fest["venue"] == "Ионотека"
    assert fest["city"] == "Saint Petersburg"
    assert fest["ticket_url"] is None
    assert "синдром навязчивых грёз" in fest["description"]
    assert "Primal Dehumanisation" in fest["description"]
    assert "Strained to Break" in fest["description"]
    assert "Karburator klub" in fest["description"]
    assert "Second Try" in fest["description"]
    assert "400 RUB" in fest["description"]

    assert fest_ru["title"] == "D.E.R.F. на Underground Metal Fest XII"
    assert fest_ru["city"] == "Санкт-Петербург"
    assert "400 рублей" in fest_ru["description"]
    assert "Underground Rock SPB" in fest_ru["description"]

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
    assert client.post("/api/v1/events/bulk-add").status_code == 200
    again = client.get("/api/v1/events", params={"lang": "en"})
    assert len(again.json()) == before


def test_event_translation_city_column_is_added_when_missing(tmp_path):
    from sqlalchemy import create_engine, inspect, text

    from app.db.session import _ensure_event_translation_city

    engine = create_engine(f"sqlite:///{tmp_path / 'legacy.db'}")
    with engine.begin() as conn:
        conn.execute(
            text(
                "CREATE TABLE eventtranslation ("
                "id INTEGER PRIMARY KEY, event_id INTEGER, lang VARCHAR, "
                "title VARCHAR, description VARCHAR)"
            )
        )
        _ensure_event_translation_city(conn)
        _ensure_event_translation_city(conn)
        columns = {column["name"] for column in inspect(conn).get_columns("eventtranslation")}
    assert "city" in columns


def test_bulk_add_events_uses_idempotent_seeding(client):
    before = client.get("/api/v1/events", params={"lang": "en"})
    assert before.status_code == 200
    before_count = len(before.json())
    assert before_count > 0

    first = client.post("/api/v1/events/bulk-add")
    second = client.post("/api/v1/events/bulk-add")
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
    assert "official band website" in values["site_description"]


def test_settings_endpoint_localizes_description(client):
    response = client.get("/api/v1/content/settings", params={"lang": "ru"})
    assert response.status_code == 200
    values = response.json()["values"]
    assert "официальный сайт" in values["site_description"]


def test_can_create_release_and_read_back(client):
    payload = {
        "slug": "test-release",
        "external_url": "https://example.com/release",
        "lang": "en",
        "title": "Test Release",
        "description": "Release from test",
        "sort_order": 99,
    }
    created = client.post("/api/v1/content/releases", json=payload)
    assert created.status_code == 200

    releases = client.get("/api/v1/content/releases", params={"lang": "en"})
    assert releases.status_code == 200
    slugs = [item["slug"] for item in releases.json()]
    assert "test-release" in slugs
