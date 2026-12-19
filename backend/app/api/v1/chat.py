from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect, status

from app.core.security import get_current_user
from app.models import User
from sqlmodel import select

from app.core.security import get_user_from_token
from app.db.session import AsyncSessionLocal
from app.models import ChatMessage

router = APIRouter()


class ConnectionManager:
    def __init__(self):
        self.active_connections: dict[str, list[WebSocket]] = {}

    async def connect(self, room: str, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.setdefault(room, []).append(websocket)

    def disconnect(self, room: str, websocket: WebSocket):
        if room in self.active_connections:
            try:
                self.active_connections[room].remove(websocket)
            except ValueError:
                pass

    async def broadcast(self, room: str, message: dict):
        conns = list(self.active_connections.get(room, []))
        for ws in conns:
            try:
                await ws.send_json(message)
            except Exception:
                self.disconnect(room, ws)


manager = ConnectionManager()


def _message_payload(message: ChatMessage) -> dict:
    return {
        'id': message.id,
        'room': message.room,
        'sender_id': message.sender_id,
        'content': message.content,
        'sent_at': message.sent_at.isoformat() if message.sent_at else None,
    }


async def list_room_messages(room: str) -> list[dict]:
    async with AsyncSessionLocal() as session:
        result = await session.exec(select(ChatMessage).where(ChatMessage.room == room).order_by(ChatMessage.sent_at.asc()))
        return [_message_payload(message) for message in result.all()]


@router.websocket('/ws/{room}')
async def websocket_endpoint(websocket: WebSocket, room: str, token: str | None = Query(default=None)):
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
                await manager.broadcast(room, _message_payload(message))
    except WebSocketDisconnect:
        manager.disconnect(room, websocket)


@router.get('/chat/messages/{room}')
async def get_messages(room: str):
    return await list_room_messages(room)


@router.post('/chat/messages/{room}')
async def post_message(room: str, payload: dict, current_user: User = Depends(get_current_user)):
    content = str(payload.get('content') or '').strip()
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail='Message is empty')
    async with AsyncSessionLocal() as session:
        message = ChatMessage(room=room, sender_id=current_user.id, content=content)
        session.add(message)
        await session.commit()
        await session.refresh(message)
    saved = _message_payload(message)
    await manager.broadcast(room, saved)
    return saved
