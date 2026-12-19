from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from sqlmodel import select

from app.db.session import AsyncSessionLocal
from app.forum_archive_data import ARCHIVE_THREADS
from app.models import Post, Thread, User

ADMIN_VK_USER_ID = 67852
COMMUNITY_VK_ID = -211531138
COMMUNITY_NAME = "D.E.R.F."
ADMIN_DISPLAY_NAME = "Алексей Добров"


def _utc_naive(timestamp: int) -> datetime:
    return datetime.fromtimestamp(timestamp, timezone.utc).replace(tzinfo=None)


def _comment_url(vk_post_id: int, vk_comment_id: int) -> str:
    return f"https://vk.com/wall-211531138_{vk_post_id}?reply={vk_comment_id}"


async def get_user_by_vk_id(vk_user_id: int) -> Optional[User]:
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(User).where(User.vk_user_id == vk_user_id))
        return result.first()


async def claim_archive_posts(user: User) -> None:
    """Attach unowned archive posts that belong to this VK account."""
    if user.id is None or user.vk_user_id is None or user.vk_user_id <= 0:
        return
    async with AsyncSessionLocal() as session:
        result = await session.exec(
            select(Post).where(Post.vk_user_id == user.vk_user_id, Post.author_id.is_(None))
        )
        posts = result.all()
        if not posts:
            return
        for post in posts:
            post.author_id = user.id
            session.add(post)
        await session.commit()


async def link_admin_vk_account(username: str) -> Optional[User]:
    """Bind VK page 67852 to the configured administrator and claim his posts."""
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(User).where(User.username == username))
        admin = result.first()
        if admin is None:
            return None
        taken = await session.exec(select(User).where(User.vk_user_id == ADMIN_VK_USER_ID))
        owner = taken.first()
        if owner is not None and owner.id != admin.id:
            return admin
        admin.vk_user_id = ADMIN_VK_USER_ID
        if not admin.display_name:
            admin.display_name = ADMIN_DISPLAY_NAME
        session.add(admin)
        await session.commit()
        await session.refresh(admin)
    await claim_archive_posts(admin)
    return admin


async def _owner_id_for_vk_user(session, vk_user_id: int) -> Optional[int]:
    if vk_user_id <= 0:
        return None
    result = await session.exec(select(User).where(User.vk_user_id == vk_user_id))
    user = result.first()
    return user.id if user is not None else None


async def seed_forum_archive() -> None:
    """Insert the six published VK conversations once, keyed by wall post id."""
    async with AsyncSessionLocal() as session:
        for item in ARCHIVE_THREADS:
            existing = await session.exec(select(Thread).where(Thread.vk_post_id == item["vk_post_id"]))
            thread = existing.first()
            if thread is None:
                thread = Thread(
                    title=item["title"],
                    source_url=item["source_url"],
                    vk_post_id=item["vk_post_id"],
                    created_at=_utc_naive(item["date"]),
                )
                session.add(thread)
                await session.commit()
                await session.refresh(thread)

                opening = Post(
                    thread_id=thread.id,
                    author_id=None,
                    author_name=COMMUNITY_NAME,
                    vk_user_id=COMMUNITY_VK_ID,
                    source_url=item["source_url"],
                    content=item["opening"],
                    created_at=_utc_naive(item["date"]),
                )
                session.add(opening)
                await session.commit()

                comment_posts: dict[int, int] = {}
                for comment in item["comments"]:
                    parent_id = comment_posts.get(comment["reply_to"]) if comment["reply_to"] else None
                    post = Post(
                        thread_id=thread.id,
                        author_id=await _owner_id_for_vk_user(session, comment["vk_user_id"]),
                        author_name=comment["author_name"],
                        vk_user_id=comment["vk_user_id"],
                        vk_comment_id=comment["vk_comment_id"],
                        source_url=_comment_url(item["vk_post_id"], comment["vk_comment_id"]),
                        parent_id=parent_id,
                        content=comment["text"],
                        created_at=_utc_naive(comment["date"]),
                    )
                    session.add(post)
                    await session.commit()
                    await session.refresh(post)
                    comment_posts[comment["vk_comment_id"]] = post.id

        alexey = await session.exec(select(User).where(User.vk_user_id == ADMIN_VK_USER_ID))
        owner = alexey.first()
    if owner is not None:
        await claim_archive_posts(owner)
