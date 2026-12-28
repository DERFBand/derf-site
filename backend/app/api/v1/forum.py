from __future__ import annotations

from collections import defaultdict
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any

from fastapi import APIRouter, HTTPException
from sqlmodel import select

if TYPE_CHECKING:
    from sqlmodel.ext.asyncio.session import AsyncSession

from app.api.deps import CurrentUser
from app.db.columns import col
from app.db.session import AsyncSessionLocal
from app.forum_archive import COMMUNITY_VK_ID
from app.models import Post, Thread, User
from app.schemas import PostCreate, PostRead, PostUpdate, ThreadCreate, ThreadRead

router = APIRouter()

THREAD_EXCERPT_CHARS = 200


def _as_utc(value: datetime | None) -> datetime | None:
    """Mark a stored naive timestamp as UTC so the browser keeps the instant."""
    if value is None or value.tzinfo is not None:
        return value
    return value.replace(tzinfo=UTC)


def _trim_excerpt(content: str) -> str:
    collapsed = " ".join(content.split())
    if len(collapsed) <= THREAD_EXCERPT_CHARS:
        return collapsed
    return f"{collapsed[:THREAD_EXCERPT_CHARS - 1].rstrip()}…"


def _author_name(user: User) -> str:
    return user.display_name or user.username


def _summaries_from_posts(posts: list[Post]) -> dict[int, dict[str, Any]]:
    grouped: dict[int, list[Post]] = defaultdict(list)
    for post in posts:
        grouped[post.thread_id].append(post)
    summaries: dict[int, dict[str, Any]] = {}
    for thread_id, thread_posts in grouped.items():
        ordered = sorted(thread_posts, key=lambda item: item.created_at)
        opener = ordered[0]
        last = ordered[-1]
        summaries[thread_id] = {
            "starter_author_name": opener.author_name,
            "starter_author_id": opener.author_id,
            "starter_vk_user_id": opener.vk_user_id,
            "reply_count": max(0, len(ordered) - 1),
            "last_activity_at": _as_utc(last.created_at),
            "excerpt": _trim_excerpt(opener.content),
        }
    return summaries


async def _summaries_for_threads(
    session: AsyncSession,
    threads: list[Thread],
) -> dict[int, dict[str, Any]]:
    """Summaries from each thread's posts, or from the creator when a thread has none."""
    thread_ids = [thread.id for thread in threads if thread.id is not None]
    posts_result = await session.exec(
        select(Post)
        .where(col(Post.thread_id).in_(thread_ids))
        .order_by(col(Post.created_at).asc()),
    )
    summaries = _summaries_from_posts(posts_result.all())
    missing_authors = {
        thread.created_by_id
        for thread in threads
        if thread.id is not None and thread.id not in summaries and thread.created_by_id is not None
    }
    if not missing_authors:
        return summaries
    users_result = await session.exec(select(User).where(col(User.id).in_(missing_authors)))
    users_by_id = {user.id: user for user in users_result.all()}
    for thread in threads:
        tid = thread.id
        if tid is None or tid in summaries or thread.created_by_id not in users_by_id:
            continue
        author = users_by_id[thread.created_by_id]
        summaries[tid] = {
            "starter_author_name": _author_name(author),
            "starter_author_id": author.id,
            "starter_vk_user_id": author.vk_user_id,
            "reply_count": 0,
            "last_activity_at": _as_utc(thread.created_at),
            "excerpt": None,
        }
    return summaries


def _thread_read(thread: Thread, summary: dict[str, Any] | None = None) -> ThreadRead:
    extra = summary or {
        "starter_author_name": None,
        "starter_author_id": None,
        "starter_vk_user_id": None,
        "reply_count": 0,
        "last_activity_at": _as_utc(thread.created_at),
        "excerpt": None,
    }
    return ThreadRead(
        id=thread.id,
        title=thread.title,
        created_by_id=thread.created_by_id,
        source_url=thread.source_url,
        created_at=_as_utc(thread.created_at),
        **extra,
    )


def _post_read(post: Post, parent: Post | None = None) -> PostRead:
    return PostRead(
        id=post.id,
        thread_id=post.thread_id,
        author_id=post.author_id,
        author_name=post.author_name,
        vk_user_id=post.vk_user_id,
        content=post.content,
        source_url=post.source_url,
        parent_id=post.parent_id,
        parent_author_name=parent.author_name if parent is not None else None,
        created_at=_as_utc(post.created_at),
        edited_at=_as_utc(post.edited_at),
    )


def _can_edit_post(user: User, post: Post) -> bool:
    if post.author_id is not None and post.author_id == user.id:
        return True
    return bool(user.is_superuser and post.vk_user_id == COMMUNITY_VK_ID)


async def _load_thread(session: AsyncSession, thread_id: int) -> Thread:
    result = await session.exec(select(Thread).where(Thread.id == thread_id))
    thread = result.first()
    if thread is None:
        raise HTTPException(status_code=404, detail="Thread not found")
    return thread


async def _load_post(session: AsyncSession, post_id: int) -> Post:
    result = await session.exec(select(Post).where(Post.id == post_id))
    post = result.first()
    if post is None:
        raise HTTPException(status_code=404, detail="Post not found")
    return post


@router.post("/threads", response_model=ThreadRead)
async def create_thread(data: ThreadCreate, current_user: CurrentUser) -> ThreadRead:
    async with AsyncSessionLocal() as session:
        thread = Thread(title=data.title, created_by_id=current_user.id)
        session.add(thread)
        await session.commit()
        await session.refresh(thread)
        return _thread_read(thread)


@router.get("/threads/{thread_id}", response_model=ThreadRead)
async def get_thread(thread_id: int) -> ThreadRead:
    async with AsyncSessionLocal() as session:
        thread = await _load_thread(session, thread_id)
        summaries = await _summaries_for_threads(session, [thread])
        extra = summaries.get(thread_id)
        return _thread_read(thread, extra)


@router.post("/threads/{thread_id}/posts", response_model=PostRead)
async def create_post(
    thread_id: int,
    data: PostCreate,
    current_user: CurrentUser,
) -> PostRead:
    async with AsyncSessionLocal() as session:
        await _load_thread(session, thread_id)
        post = Post(
            thread_id=thread_id,
            author_id=current_user.id,
            author_name=_author_name(current_user),
            vk_user_id=current_user.vk_user_id,
            content=data.content,
        )
        session.add(post)
        await session.commit()
        await session.refresh(post)
        return _post_read(post)


@router.get("/threads/{thread_id}/posts", response_model=list[PostRead])
async def list_posts(thread_id: int) -> list[PostRead]:
    async with AsyncSessionLocal() as session:
        await _load_thread(session, thread_id)
        result = await session.exec(
            select(Post)
            .where(col(Post.thread_id) == thread_id)
            .order_by(col(Post.created_at).asc()),
        )
        posts = result.all()
        by_id = {post.id: post for post in posts if post.id is not None}
        return [
            _post_read(post, by_id.get(post.parent_id) if post.parent_id else None)
            for post in posts
        ]


@router.post("/posts/{post_id}/edit", response_model=PostRead)
async def edit_post(
    post_id: int,
    data: PostUpdate,
    current_user: CurrentUser,
) -> PostRead:
    async with AsyncSessionLocal() as session:
        post = await _load_post(session, post_id)
        if not _can_edit_post(current_user, post):
            raise HTTPException(status_code=403, detail="You can edit only your own posts")
        post.content = data.content
        post.edited_at = datetime.now(UTC)
        session.add(post)
        await session.commit()
        await session.refresh(post)
        parent = None
        if post.parent_id:
            parent_result = await session.exec(select(Post).where(Post.id == post.parent_id))
            parent = parent_result.first()
        return _post_read(post, parent)


@router.get("/threads", response_model=list[ThreadRead])
async def list_threads() -> list[ThreadRead]:
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(Thread).order_by(col(Thread.created_at).desc()))
        threads = result.all()
        if not threads:
            return []
        summaries = await _summaries_for_threads(session, threads)
        out: list[ThreadRead] = []
        for thread in threads:
            tid = thread.id
            extra = summaries.get(tid) if tid is not None else None
            out.append(_thread_read(thread, extra))
        return out
