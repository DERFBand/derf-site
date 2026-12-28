"""Shared FastAPI dependency type aliases."""

from __future__ import annotations

from typing import Annotated

from fastapi import Depends

from app.core.security import get_current_superuser, get_current_user
from app.models import User

CurrentUser = Annotated[User, Depends(get_current_user)]
Superuser = Annotated[User, Depends(get_current_superuser)]
