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
    assert len(photos) >= 400
    assert len(videos) == 85
    assert all(item["url"] != "/assets/logo-placeholder.svg" for item in russian_items)
    assert all("logo-placeholder" not in (item.get("thumbnail_url") or "") for item in russian_items)

    cdn_markers = ("vkuserphoto.ru", "userapi.com", "okcdn.ru", "ytimg.com", "mycdn.me")
    for item in photos:
        assert item["url"].startswith("/assets/")
        assert not any(marker in item["url"] for marker in cdn_markers)
        photo_path = public_root / item["url"].lstrip("/")
        assert photo_path.is_file(), item["url"]
    for item in videos:
        assert item["url"].startswith("https://vkvideo.ru/") or item["url"].startswith("https://www.youtube.com/")
        thumb = item["thumbnail_url"]
        assert thumb.startswith("/assets/gallery/videos/")
        assert not any(marker in thumb for marker in cdn_markers)
        assert (public_root / thumb.lstrip("/")).is_file(), thumb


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
