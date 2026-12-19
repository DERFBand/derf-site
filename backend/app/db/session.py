from sqlalchemy import inspect, text
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

from app import models
from app.core.config import settings

engine = create_async_engine(str(settings.DATABASE_URL), echo=False, future=True)
AsyncSessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


def _ensure_event_translation_city(sync_conn) -> None:
    """Add the localized city column when the table already exists.

    create_all does not alter an existing table. The column is nullable, so
    older rows keep their city on the event itself.
    """
    inspector = inspect(sync_conn)
    if "eventtranslation" not in inspector.get_table_names():
        return
    column_names = {column["name"] for column in inspector.get_columns("eventtranslation")}
    if "city" in column_names:
        return
    sync_conn.execute(text("ALTER TABLE eventtranslation ADD COLUMN city VARCHAR"))


def _ensure_user_email_unique(sync_conn) -> None:
    """Add a unique email index when the user table already exists.

    create_all does not alter an existing table. Multiple accounts may omit an
    email; the unique index still allows more than one NULL.
    """
    inspector = inspect(sync_conn)
    if "user" not in inspector.get_table_names():
        return
    indexes = inspector.get_indexes("user")
    if any(index.get("unique") and index.get("column_names") == ["email"] for index in indexes):
        return
    unique_constraints = inspector.get_unique_constraints("user")
    if any(constraint.get("column_names") == ["email"] for constraint in unique_constraints):
        return
    sync_conn.execute(text('CREATE UNIQUE INDEX IF NOT EXISTS uq_user_email ON "user" (email)'))


async def init_db():
    # Create tables if they don't exist (for dev/testing). In prod use alembic migrations.
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
        await conn.run_sync(_ensure_event_translation_city)
        await conn.run_sync(_ensure_user_email_unique)
