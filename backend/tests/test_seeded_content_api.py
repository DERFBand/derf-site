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


def test_december_2026_shows_from_the_vk_wall(client, monkeypatch, admin_headers):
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
    assert client.post("/api/v1/events/bulk-add", headers=admin_headers).status_code == 200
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


def test_user_email_unique_index_is_added_when_missing(tmp_path):
    from sqlalchemy import create_engine, inspect, text
    from sqlalchemy.exc import IntegrityError

    from app.db.session import _ensure_user_email_unique

    engine = create_engine(f"sqlite:///{tmp_path / 'legacy-user.db'}")
    with engine.begin() as conn:
        conn.execute(text('CREATE TABLE "user" (id INTEGER PRIMARY KEY, username VARCHAR, email VARCHAR)'))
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
            conn.execute(text('INSERT INTO "user" (username, email) VALUES ("b", "same@example.com")'))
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
    assert "official band website" in values["site_description"]


def test_settings_endpoint_localizes_description(client):
    response = client.get("/api/v1/content/settings", params={"lang": "ru"})
    assert response.status_code == 200
    values = response.json()["values"]
    assert "официальный сайт" in values["site_description"]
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
    assert freshness_en["city"] == "Saint Petersburg"
    assert freshness_en["title"] == "D.E.R.F. at Свежесть Фест, day 1"

    russian_press = client.get("/api/v1/content/press", params={"lang": "ru"}).json()
    english_press = client.get("/api/v1/content/press", params={"lang": "en"}).json()
    russian_titles = {item["title"] for item in russian_press}
    english_titles = {item["title"] for item in english_press}
    assert "Тексты песен D.E.R.F." in russian_titles
    assert "D.E.R.F. song lyrics" in english_titles
    assert "Тексты песен D.E.R.F." not in english_titles

    hideout_de = next(
        item for item in client.get("/api/v1/content/releases", params={"lang": "de"}).json()
        if item["slug"] == "SJMpv"
    )
    hideout_fr = next(
        item for item in client.get("/api/v1/content/releases", params={"lang": "fr"}).json()
        if item["slug"] == "SJMpv"
    )
    assert hideout_de["title"] == "D.E.R.F. -- Hideout"
    assert hideout_fr["title"] == "D.E.R.F. -- Hideout"

    german_settings = client.get("/api/v1/content/settings", params={"lang": "de"}).json()["values"]
    french_settings = client.get("/api/v1/content/settings", params={"lang": "fr"}).json()["values"]
    assert german_settings["site_title_suffix"] == "Offizielle Website"
    assert french_settings["site_title_suffix"] == "Site officiel"

    german_media = client.get("/api/v1/media/list", params={"lang": "de"}).json()
    french_media = client.get("/api/v1/media/list", params={"lang": "en-GB"}).json()
    assert any(item["url"] == "/assets/bg-hero.jpg" for item in german_media)
    assert any(item["url"] == "/assets/bg-hero.jpg" for item in french_media)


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
    assert client.post("/api/v1/media/upload", files=upload, data={"media_type": "photo"}).status_code == 401

    assert client.post("/api/v1/content/releases", json=release, headers=user_headers).status_code == 403
    assert client.post("/api/v1/events/bulk-add", headers=user_headers).status_code == 403
    assert client.post(
        "/api/v1/media/upload",
        files=upload,
        data={"media_type": "photo"},
        headers=user_headers,
    ).status_code == 403

    created = client.post("/api/v1/content/releases", json=release, headers=admin_headers)
    assert created.status_code == 200
    assert created.json()["slug"] == "closed-release"
