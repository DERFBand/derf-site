from __future__ import annotations


def test_engine_uses_the_sqlite_url_set_before_import():
    from app.db.session import engine

    assert str(engine.url).startswith("sqlite+aiosqlite:///")


def test_home_content_includes_seeded_db_data(client):
    response = client.get("/api/v1/content/home", params={"lang": "en"})
    assert response.status_code == 200
    data = response.json()

    assert data["latest_release"] is not None
    assert len(data["press_items"]) > 0
    assert len(data["site_links"]) > 0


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

    muzsmi = _press_by_url(english_items, "https://muzsmi.ru/2024/12/18/gruppa-d-e-r-f-4-yazika-i-1-cel-na-troix/")
    muzsmi_ru = _press_by_url(russian_items, "https://muzsmi.ru/2024/12/18/gruppa-d-e-r-f-4-yazika-i-1-cel-na-troix/")
    assert muzsmi["kind"] == "interview"
    assert muzsmi["source"] == "MUZSMI"
    assert muzsmi["published_at"].startswith("2024-12-18")
    assert muzsmi["title"] == "D.E.R.F. – 4 languages and 1 goal for three"
    assert muzsmi_ru["title"] == "Группа D.E.R.F. – 4 языка и 1 цель на троих"

    lyrics = _press_by_url(english_items, "https://vk.com/@derfmusic-teksty-pesen-derf")
    lyrics_ru = _press_by_url(russian_items, "https://vk.com/@derfmusic-teksty-pesen-derf")
    assert lyrics["published_at"].startswith("2025-07-17")
    assert lyrics["title"] == "D.E.R.F. song lyrics"
    assert lyrics_ru["title"] == "Тексты песен D.E.R.F."

    recording = _press_by_url(russian_items, "https://vk.com/@derfmusic-o-zapisi-nastoyaschego-rokametala")
    recording_en = _press_by_url(english_items, "https://vk.com/@derfmusic-o-zapisi-nastoyaschego-rokametala")
    assert recording["published_at"].startswith("2024-12-02")
    assert recording["title"] == "О записи «настоящего» рока/метала"
    assert recording_en["title"] == 'On recording "real" rock/metal'

    credits = _press_by_url(english_items, "https://vk.com/@derfmusic-blagodarnosti-post-1")
    credits_ru = _press_by_url(russian_items, "https://vk.com/@derfmusic-blagodarnosti-post-1")
    assert credits["published_at"].startswith("2025-09-22")
    assert credits["title"] == "Credits post No. 1"
    assert credits_ru["title"] == "Благодарности пост №1"

    links = client.get("/api/v1/content/links")
    link_urls = {item["url"] for item in links.json()}
    assert "https://www.youtube.com/@D_E_R_F" in link_urls
    assert "https://vkvideo.ru/@derfmusic/all" in link_urls


def test_seed_fills_missing_press_language_and_drops_video_archives(client):
    import asyncio
    from sqlmodel import select

    from app.crud import seed_default_content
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
                    select(PressItem).where(PressItem.url == "http://www.heavymusic.ru/article/1009/")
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


def test_releases_and_credited_videos_carry_public_credits(client):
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
    asset_photos = [
        item for item in english_media
        if item["media_type"] == "photo" and str(item["url"]).startswith("/assets/")
    ]
    assert len(asset_photos) == 1
    assert asset_photos[0]["url"] == "/assets/bg-hero.jpg"

    english_videos = {item["url"]: item for item in english_media if item["media_type"] == "video"}
    russian_videos = {item["url"]: item for item in russian_media if item["media_type"] == "video"}
    schmerz = "https://vkvideo.ru/video-211531138_456239124"
    save_your_life = "https://vkvideo.ru/video-211531138_456239119"
    assert set(english_videos) == {schmerz, save_your_life}
    assert set(russian_videos) == {schmerz, save_your_life}
    assert "Pavel Fominenko" in english_videos[schmerz]["caption"]
    assert "Viktor Levchenko" in english_videos[schmerz]["caption"]
    assert "Viktor Levchenko" in english_videos[save_your_life]["caption"]
    assert "Павел Фоминенко" in russian_videos[schmerz]["caption"]
    assert "Виктор Левченко" in russian_videos[save_your_life]["caption"]
    assert all(item["is_featured"] is False for item in english_videos.values())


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
