"""After seeding, row counts and media URL set match golden_fingerprint.json."""
from __future__ import annotations

import asyncio
import hashlib
import json
from pathlib import Path

from sqlmodel import select

from app.catalog_loader import catalog_dir
from app.crud import seed_default_content
from app.db.session import AsyncSessionLocal, init_db
from app.models import Event, MediaItem, PressItem, Release, Song


async def _fingerprint_after_seed() -> dict:
    await seed_default_content()
    async with AsyncSessionLocal() as session:
        events = (await session.exec(select(Event))).all()
        songs = (await session.exec(select(Song))).all()
        releases = (await session.exec(select(Release))).all()
        press = (await session.exec(select(PressItem))).all()
        media = (await session.exec(select(MediaItem).order_by(MediaItem.url))).all()
    videos = [m for m in media if m.media_type == "video"]
    return {
        "events": len(events),
        "songs": len(songs),
        "releases": len(releases),
        "press": len(press),
        "media": len(media),
        "videos": len(videos),
        "vk_videos": sum(1 for m in videos if m.source == "vk"),
        "media_urls_sha256": hashlib.sha256(
            json.dumps([m.url for m in media], ensure_ascii=False).encode()
        ).hexdigest(),
    }


def test_seed_from_json_matches_golden_fingerprint():
    asyncio.run(init_db())
    golden = json.loads((catalog_dir() / "golden_fingerprint.json").read_text(encoding="utf-8"))
    snapshot = asyncio.run(_fingerprint_after_seed())
    for key, expected in golden.items():
        assert snapshot[key] == expected, f"{key}: {snapshot[key]} != {expected}"