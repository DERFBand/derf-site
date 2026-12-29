from __future__ import annotations

from datetime import datetime
from zoneinfo import ZoneInfo

from app.home_featured_media import select_home_featured_media

_MOSCOW = ZoneInfo("Europe/Moscow")
_NOW = datetime(2026, 12, 25, 12, 0, tzinfo=_MOSCOW)


def test_select_home_featured_media_uses_newest_qualifying_gig():
    events = [
        {
            "start_at": "2025-10-26T19:00:00",
            "is_cancelled": False,
            "image_url": "/assets/gallery/photos/457239447.jpg",
            "source_url": None,
        },
        {
            "start_at": "2026-12-19T19:00:00",
            "is_cancelled": False,
            "image_url": "/assets/gallery/photos/457239546.jpg",
            "source_url": "https://vk.com/club240499961",
            "recording_url": "https://vkvideo.ru/playlist/-211531138_10",
        },
    ]
    media = [
        {
            "id": 1,
            "media_type": "photo",
            "url": "/assets/gallery/photos/457239447.jpg",
            "thumbnail_url": "/assets/gallery/photos/457239447.jpg",
            "title": "D.E.R.F. at JamFest, 26 October 2025",
            "is_featured": True,
        },
        {
            "id": 4,
            "media_type": "photo",
            "source_id": "457239546",
            "url": "/assets/gallery/photos/457239546.jpg",
            "thumbnail_url": "/assets/gallery/photos/457239546.jpg",
            "title": "Свежесть Фест flyer",
            "is_featured": False,
        },
        {
            "id": 2,
            "media_type": "video",
            "source_id": "456239198",
            "url": "https://vkvideo.ru/video-211531138_456239198",
            "thumbnail_url": "/assets/gallery/videos/vk-456239198.jpg",
            "title": "D.E.R.F. - Das Licht (СПб, «Свежесть Фест», Fish Fabrique, 2026-12-19)",
            "is_featured": False,
        },
        {
            "id": 3,
            "media_type": "video",
            "source_id": "456239204",
            "url": "https://vkvideo.ru/video-211531138_456239204",
            "thumbnail_url": "/assets/gallery/videos/vk-456239204.jpg",
            "title": "D.E.R.F. - Memory (СПб, «Свежесть Фест», Fish Fabrique, 2026-12-19)",
            "is_featured": False,
        },
    ]

    picked = select_home_featured_media(events, media, now=_NOW, limit=6)
    assert [item["id"] for item in picked] == [4, 2, 3]


def test_select_home_featured_media_falls_back_to_is_featured():
    events = [
        {
            "start_at": "2024-02-01T19:00:00",
            "is_cancelled": False,
            "image_url": "/assets/gallery/photos/old.jpg",
            "source_url": None,
        },
    ]
    media = [
        {
            "id": 1,
            "media_type": "photo",
            "url": "/assets/gallery/photos/old.jpg",
            "thumbnail_url": "/assets/gallery/photos/old.jpg",
            "title": "D.E.R.F. in 2024",
            "is_featured": False,
        },
        {
            "id": 2,
            "media_type": "photo",
            "url": "/assets/gallery/photos/457239447.jpg",
            "thumbnail_url": "/assets/gallery/photos/457239447.jpg",
            "title": "D.E.R.F. at JamFest, 26 October 2025",
            "is_featured": True,
        },
    ]

    picked = select_home_featured_media(events, media, now=_NOW, limit=3)
    assert picked == [media[1]]
