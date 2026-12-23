from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.v1.auth import _to_user_read
from app.core.security import get_current_superuser
from app.crud import count_superusers, get_user_by_id, list_users, update_user_admin_flags
from app.models import User
from app.schemas import UserAdminUpdate, UserRead

router = APIRouter()


@router.get("/users", response_model=list[UserRead])
async def list_admin_users(_: User = Depends(get_current_superuser)):
    users = await list_users()
    return [_to_user_read(user) for user in users]


@router.patch("/users/{user_id}", response_model=UserRead)
async def patch_admin_user(
    user_id: int,
    payload: UserAdminUpdate,
    actor: User = Depends(get_current_superuser),
):
    if payload.is_superuser is None and payload.is_active is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No fields to update")

    target = await get_user_by_id(user_id)
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    if user_id == actor.id:
        if payload.is_active is False:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot deactivate your own account")
        if payload.is_superuser is False:
            remaining = await count_superusers(exclude_user_id=actor.id)
            if remaining == 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Cannot remove the last superuser privilege from yourself",
                )

    if payload.is_superuser is False and target.is_superuser:
        remaining = await count_superusers(exclude_user_id=user_id)
        if remaining == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot remove the last superuser",
            )

    updated = await update_user_admin_flags(
        user_id,
        is_superuser=payload.is_superuser,
        is_active=payload.is_active,
    )
    if updated is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return _to_user_read(updated)