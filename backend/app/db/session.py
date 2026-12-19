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


def _ensure_song_lyrics(sync_conn) -> None:
    """Add the nullable lyrics column when the song table already exists.

    create_all does not alter an existing table. SQLite and PostgreSQL both
    accept ADD COLUMN lyrics TEXT, and older rows keep a NULL until seed
    writes the published text.
    """
    inspector = inspect(sync_conn)
    if "song" not in inspector.get_table_names():
        return
    column_names = {column["name"] for column in inspector.get_columns("song")}
    if "lyrics" in column_names:
        return
    sync_conn.execute(text("ALTER TABLE song ADD COLUMN lyrics TEXT"))


def _ensure_nullable_image_url_column(sync_conn, table_name: str) -> None:
    """Add a nullable image_url column when the table already exists.

    create_all does not alter an existing table. SQLite and PostgreSQL both
    accept ADD COLUMN for a nullable VARCHAR.
    """
    inspector = inspect(sync_conn)
    if table_name not in inspector.get_table_names():
        return
    column_names = {column["name"] for column in inspector.get_columns(table_name)}
    if "image_url" in column_names:
        return
    sync_conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN image_url VARCHAR"))


def _ensure_catalog_image_url_columns(sync_conn) -> None:
    """Add image_url to event, song, and pressitem on databases created earlier."""
    for table_name in ("event", "song", "pressitem"):
        _ensure_nullable_image_url_column(sync_conn, table_name)


def _ensure_user_email_unique(sync_conn) -> None:
    """Add a unique index on user.email when the table already exists.

    create_all does not alter an existing table. SQLite and PostgreSQL both
    allow several NULL emails under a unique index.
    """
    inspector = inspect(sync_conn)
    if "user" not in inspector.get_table_names():
        return
    for index in inspector.get_indexes("user"):
        if index.get("unique") and index.get("column_names") == ["email"]:
            return
    for constraint in inspector.get_unique_constraints("user"):
        if constraint.get("column_names") == ["email"]:
            return
    sync_conn.execute(text('CREATE UNIQUE INDEX IF NOT EXISTS uq_user_email ON "user" (email)'))


async def init_db():
    # Create tables if they don't exist (for dev/testing). In prod use alembic migrations.
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
        await conn.run_sync(_ensure_event_translation_city)
        await conn.run_sync(_ensure_song_lyrics)
        await conn.run_sync(_ensure_catalog_image_url_columns)
        await conn.run_sync(_ensure_user_email_unique)
