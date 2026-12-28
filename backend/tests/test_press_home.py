from app.press_home import select_home_press_items


def _item(url: str, *, kind: str, source: str, published_at: str) -> dict:
    return {
        "url": url,
        "kind": kind,
        "source": source,
        "published_at": published_at,
    }


def test_home_press_keeps_newest_when_no_external_features():
    items = [
        _item("https://vk.com/a", kind="article", source="VK", published_at="2025-01-02"),
        _item("https://vk.com/b", kind="article", source="VK", published_at="2025-01-01"),
    ]
    assert select_home_press_items(items, limit=4) == items


def test_home_press_puts_external_interviews_ahead_of_vk_articles():
    items = [
        _item("https://vk.com/credits", kind="article", source="VK", published_at="2025-09-22"),
        _item("https://vk.com/lyrics", kind="article", source="VK", published_at="2025-07-17"),
        _item("https://muzsmi.ru/x", kind="interview", source="MUZSMI", published_at="2024-12-18"),
        _item(
            "http://heavymusic.ru/y",
            kind="interview",
            source="HeavyMusic.ru",
            published_at="2024-12-12",
        ),
        _item("https://vk.com/recording", kind="article", source="VK", published_at="2024-12-02"),
    ]
    home = select_home_press_items(items, limit=4)
    urls = [row["url"] for row in home]
    assert urls[:2] == ["https://muzsmi.ru/x", "http://heavymusic.ru/y"]
    assert urls[2:] == ["https://vk.com/credits", "https://vk.com/lyrics"]
    assert "https://vk.com/recording" not in urls
