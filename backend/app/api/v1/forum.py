from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import select

from app.core.security import get_current_user
from app.db.session import AsyncSessionLocal
from app.forum_archive import COMMUNITY_VK_ID
from app.models import Post, Thread, User
from app.schemas import PostCreate, PostRead, PostUpdate, ThreadCreate, ThreadRead

router = APIRouter()


def _as_utc(value: datetime | None) -> datetime | None:
    """Mark a stored naive timestamp as UTC so the browser keeps the instant."""
    if value is None or value.tzinfo is not None:
        return value
    return value.replace(tzinfo=timezone.utc)


def _thread_read(thread: Thread) -> ThreadRead:
    return ThreadRead(
        id=thread.id,
        title=thread.title,
        created_by_id=thread.created_by_id,
        source_url=thread.source_url,
        created_at=_as_utc(thread.created_at),
    )


def _author_name(user: User) -> str:
    return user.display_name or user.username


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


async def _load_thread(session, thread_id: int) -> Thread:
    result = await session.exec(select(Thread).where(Thread.id == thread_id))
    thread = result.first()
    if thread is None:
        raise HTTPException(status_code=404, detail='Thread not found')
    return thread


async def _load_post(session, post_id: int) -> Post:
    result = await session.exec(select(Post).where(Post.id == post_id))
    post = result.first()
    if post is None:
        raise HTTPException(status_code=404, detail='Post not found')
    return post


@router.post('/threads', response_model=ThreadRead)
async def create_thread(data: ThreadCreate, current_user: User = Depends(get_current_user)):
    async with AsyncSessionLocal() as session:
        thread = Thread(title=data.title, created_by_id=current_user.id)
        session.add(thread)
        await session.commit()
        await session.refresh(thread)
        return _thread_read(thread)


@router.get('/threads/{thread_id}', response_model=ThreadRead)
async def get_thread(thread_id: int):
    async with AsyncSessionLocal() as session:
        thread = await _load_thread(session, thread_id)
        return _thread_read(thread)


@router.post('/threads/{thread_id}/posts', response_model=PostRead)
async def create_post(thread_id: int, data: PostCreate, current_user: User = Depends(get_current_user)):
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


@router.get('/threads/{thread_id}/posts', response_model=list[PostRead])
async def list_posts(thread_id: int):
    async with AsyncSessionLocal() as session:
        await _load_thread(session, thread_id)
        result = await session.exec(select(Post).where(Post.thread_id == thread_id).order_by(Post.created_at.asc()))
        posts = result.all()
        by_id = {post.id: post for post in posts}
        return [_post_read(post, by_id.get(post.parent_id) if post.parent_id else None) for post in posts]


@router.post('/posts/{post_id}/edit', response_model=PostRead)
async def edit_post(post_id: int, data: PostUpdate, current_user: User = Depends(get_current_user)):
    async with AsyncSessionLocal() as session:
        post = await _load_post(session, post_id)
        if not _can_edit_post(current_user, post):
            raise HTTPException(status_code=403, detail='You can edit only your own posts')
        post.content = data.content
        post.edited_at = datetime.utcnow()
        session.add(post)
        await session.commit()
        await session.refresh(post)
        parent = None
        if post.parent_id:
            parent_result = await session.exec(select(Post).where(Post.id == post.parent_id))
            parent = parent_result.first()
        return _post_read(post, parent)


@router.get('/threads', response_model=list[ThreadRead])
async def list_threads():
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(Thread).order_by(Thread.created_at.desc()))
        return [_thread_read(thread) for thread in result.all()]
