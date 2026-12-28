#!/usr/bin/env python3
"""Print a stable fingerprint of catalogue rows after seeding (for prod checks)."""
from __future__ import annotations

import asyncio
import hashlib
import json
import sys

from sqlmodel import select

from app.catalog_admin.seed import seed_default_content
from app.db.session import AsyncSessionLocal, init_db
from app.models import Event, MediaItem, PressItem, Release, Song


async def _collect() -> dict:
    await seed_default_content()
    async with AsyncSessionLocal() as session:
        events = (await session.exec(select(Event).order_by(Event.id))).all()
        songs = (await session.exec(select(Song).order_by(Song.slug))).all()
        releases = (await session.exec(select(Release).order_by(Release.slug))).all()
        press = (await session.exec(select(PressItem).order_by(PressItem.url))).all()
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
        "event_ids": [e.id for e in events],
        "media_urls_sha256": hashlib.sha256(
            json.dumps([m.url for m in media], ensure_ascii=False).encode()
        ).hexdigest(),
    }


async def main() -> None:
    await init_db()
    print(json.dumps(await _collect(), indent=2, sort_keys=True))


if __name__ == "__main__":
    asyncio.run(main())
    sys.exit(0)