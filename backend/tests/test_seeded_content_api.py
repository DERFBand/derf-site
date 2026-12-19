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

    from app.show_time import SHOW_TIMEZONE

    monkeypatch.setattr(
        "app.show_time.show_now",
        lambda: datetime(2026, 12, 18, 12, 0, tzinfo=SHOW_TIMEZONE),
    )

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


def _sqlite_path() -> str:
    from app.core.config import settings

    return str(settings.DATABASE_URL).split("///", 1)[1]


def test_corrected_venues_russian_titles_and_imported_vk_shows(client):
    english = client.get("/api/v1/events", params={"lang": "en"}).json()
    russian = client.get("/api/v1/events", params={"lang": "ru"}).json()

    premiere = _event_starting(english, "2024-02-01T19:00:00")
    premiere_ru = _event_starting(russian, "2024-02-01T19:00:00")
    assert premiere["venue"] == "ГаражСарай"
    assert premiere["source_url"] == "https://vk.com/event224271480"
    assert premiere_ru["city"] == "Санкт-Петербург"
    assert premiere_ru["title"] == "Сольный концерт D.E.R.F. в «ГаражСарае»"

    may_show = _event_starting(english, "2024-05-25T19:00:00")
    assert may_show["venue"] == "ГаражСарай"

    fish = _event_starting(english, "2024-11-17T19:00:00")
    assert fish["venue"] == "Fish Fabrique Nouvelle"

    venues = {item["venue"] for item in english}
    assert "MoneyHoney" not in venues
    assert "Saint Petersburg" not in venues
    assert "Ionoteka" not in venues
    assert "Fish Fabrique" not in venues

    january = _event_starting(english, "2026-01-03T18:00:00")
    assert january["venue"] == "Ионотека"
    december_fest = _event_starting(english, "2025-12-04T18:30:00")
    assert december_fest["venue"] == "Ионотека"

    imported = {
        "2026-03-26T18:00:00": ("Ионотека", "https://vkvideo.ru/video-211531138_456239166"),
        "2026-05-01T18:00:00": ("Ионотека", "https://vk.com/wall-211531138_368"),
        "2026-05-30T19:00:00": ("ГаражСарай", "https://vk.com/wall-211531138_379"),
        "2026-08-21T17:00:00": ("Ионотека", "https://vk.com/wall-211531138_386"),
        "2026-11-15T19:00:00": ("Ионотека", "https://vkvideo.ru/video-211531138_456239191"),
    }
    for start_at, (venue, source_url) in imported.items():
        event = _event_starting(english, start_at)
        event_ru = _event_starting(russian, start_at)
        assert event["venue"] == venue
        assert event["source_url"] == source_url
        assert event_ru["city"] == "Санкт-Петербург"
        assert event_ru["title"]

    starts = [item["start_at"] for item in english]
    assert not any(str(start).startswith("2020-10-27") for start in starts)
    assert not any(str(start).startswith("2026-06-21") for start in starts)
    assert _event_starting(english, "2026-12-19T19:00:00")["ticket_url"] == "https://vk.cc/d0pF1t"
    assert _event_starting(english, "2026-12-30T18:00:00")["venue"] == "Ионотека"


def test_reseed_updates_the_existing_concert_instead_of_inserting_a_duplicate(client):
    import sqlite3

    connection = sqlite3.connect(_sqlite_path())
    try:
        connection.execute(
            "UPDATE event SET title = ?, venue = ?, city = ? WHERE start_at LIKE ?",
            ("Concert by D.E.R.F.", "Saint Petersburg", "Saint Petersburg", "2024-02-01%"),
        )
        connection.execute(
            "UPDATE eventtranslation SET title = ?, city = ? WHERE event_id = ("
            "SELECT id FROM event WHERE start_at LIKE ?) AND lang = ?",
            ("Concert by D.E.R.F.", None, "2024-02-01%", "en"),
        )
        connection.commit()
        before = connection.execute("SELECT COUNT(*) FROM event").fetchone()[0]
    finally:
        connection.close()

    stale = _event_starting(client.get("/api/v1/events", params={"lang": "en"}).json(), "2024-02-01T19:00:00")
    assert stale["venue"] == "Saint Petersburg"

    assert client.post("/api/v1/events/bulk-add").status_code == 200
    events = client.get("/api/v1/events", params={"lang": "en"}).json()
    restored = _event_starting(events, "2024-02-01T19:00:00")
    assert restored["venue"] == "ГаражСарай"
    assert restored["title"] == "Concert by D.E.R.F. at ГаражСарай"
    assert len(events) == before


def test_reseed_removes_a_same_day_duplicate_concert(client):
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

    assert client.post("/api/v1/events/bulk-add").status_code == 200
    events = client.get("/api/v1/events", params={"lang": "en"}).json()
    matches = [item for item in events if str(item["start_at"]).startswith("2024-02-01")]
    assert len(matches) == 1
    assert matches[0]["venue"] == "ГаражСарай"


def test_home_next_show_uses_saint_petersburg_time(client, monkeypatch):
    from datetime import datetime

    from app.show_time import SHOW_TIMEZONE

    monkeypatch.setattr(
        "app.show_time.show_now",
        lambda: datetime(2026, 12, 19, 20, 0, tzinfo=SHOW_TIMEZONE),
    )
    next_show = client.get("/api/v1/content/home", params={"lang": "en"}).json()["next_event"]
    assert next_show["title"] == "D.E.R.F. at Underground Metal Fest XII"
    assert str(next_show["start_at"]).startswith("2026-12-30T18:00:00")


def test_cancelled_show_is_not_the_next_show(client, monkeypatch):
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
        cancelled = _event_starting(client.get("/api/v1/events", params={"lang": "en"}).json(), "2026-12-19T19:00:00")
        assert cancelled["is_cancelled"] is True
        next_show = client.get("/api/v1/content/home", params={"lang": "en"}).json()["next_event"]
        assert str(next_show["start_at"]).startswith("2026-12-30T18:00:00")
        assert client.post("/api/v1/events/bulk-add").status_code == 200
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
