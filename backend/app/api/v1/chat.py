from __future__ import annotations

import contextlib
from typing import Annotated, Any

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    WebSocket,
    WebSocketDisconnect,
    status,
)
from sqlmodel import select

from app.core.security import get_current_user, get_user_from_token
from app.db.columns import col
from app.db.session import AsyncSessionLocal
from app.models import ChatMessage, User

router = APIRouter()


class ConnectionManager:
    def __init__(self) -> None:
        self.active_connections: dict[str, list[WebSocket]] = {}

    async def connect(self, room: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active_connections.setdefault(room, []).append(websocket)

    def disconnect(self, room: str, websocket: WebSocket) -> None:
        if room in self.active_connections:
            with contextlib.suppress(ValueError):
                self.active_connections[room].remove(websocket)

    async def broadcast(self, room: str, message: dict[str, Any]) -> None:
        conns = list(self.active_connections.get(room, []))
        for ws in conns:
            try:
                await ws.send_json(message)
            except (RuntimeError, WebSocketDisconnect, TypeError, ValueError):
                self.disconnect(room, ws)


manager = ConnectionManager()


def _sender_name(user: User | None) -> str | None:
    if user is None:
        return None
    return user.display_name or user.username


def _message_payload(message: ChatMessage, *, sender: User | None = None) -> dict[str, Any]:
    return {
        "id": message.id,
        "room": message.room,
        "sender_id": message.sender_id,
        "sender_name": _sender_name(sender),
        "content": message.content,
        "sent_at": message.sent_at.isoformat() if message.sent_at else None,
    }


async def list_room_messages(room: str) -> list[dict[str, Any]]:
    async with AsyncSessionLocal() as session:
        result = await session.exec(
            select(ChatMessage)
            .where(ChatMessage.room == room)
            .order_by(col(ChatMessage.sent_at).asc()),
        )
        messages = result.all()
        sender_ids = {
            message.sender_id for message in messages if message.sender_id is not None
        }
        senders_by_id: dict[int, User] = {}
        if sender_ids:
            users = await session.exec(select(User).where(col(User.id).in_(sender_ids)))
            senders_by_id = {
                user.id: user for user in users.all() if user.id is not None
            }
        return [
            _message_payload(
                message,
                sender=(
                    senders_by_id.get(message.sender_id)
                    if message.sender_id is not None
                    else None
                ),
            )
            for message in messages
        ]


@router.websocket("/ws/{room}")
async def websocket_endpoint(
    websocket: WebSocket,
    room: str,
    token: str | None = Query(default=None),
) -> None:
    user = await get_user_from_token(token) if token else None
    if not user:
        await websocket.close(code=1008)
        return
    await manager.connect(room, websocket)
    try:
        for payload in await list_room_messages(room):
            await websocket.send_json(payload)
        async with AsyncSessionLocal() as session:
            while True:
                data = await websocket.receive_text()
                message = ChatMessage(room=room, sender_id=user.id, content=data)
                session.add(message)
                await session.commit()
                await session.refresh(message)
                await manager.broadcast(room, _message_payload(message, sender=user))
    except WebSocketDisconnect:
        manager.disconnect(room, websocket)


@router.get("/chat/messages/{room}")
async def get_messages(room: str) -> list[dict[str, Any]]:
    return await list_room_messages(room)


@router.post("/chat/messages/{room}")
async def post_message(
    room: str,
    payload: dict[str, Any],
    current_user: Annotated[User, Depends(get_current_user)],
) -> dict[str, Any]:
    content = str(payload.get("content") or "").strip()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message is empty",
        )
    async with AsyncSessionLocal() as session:
        message = ChatMessage(room=room, sender_id=current_user.id, content=content)
        session.add(message)
        await session.commit()
        await session.refresh(message)
    saved = _message_payload(message, sender=current_user)
    await manager.broadcast(room, saved)
    return saved
