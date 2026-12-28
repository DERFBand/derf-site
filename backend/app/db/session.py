from sqlalchemy import inspect, text
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

from app.core.config import settings

engine = create_async_engine(str(settings.DATABASE_URL), echo=False, future=True)
AsyncSessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


def _ensure_event_translation_place_columns(sync_conn: Connection) -> None:
    """Add localized city and venue columns when the table already exists.

    create_all does not alter an existing table. The columns are nullable, so
    older rows keep their place names on the event itself until the next seed.
    """
    inspector = inspect(sync_conn)
    if "eventtranslation" not in inspector.get_table_names():
        return
    column_names = {column["name"] for column in inspector.get_columns("eventtranslation")}
    for column_name in ("city", "venue"):
        if column_name in column_names:
            continue
        sync_conn.execute(text(f"ALTER TABLE eventtranslation ADD COLUMN {column_name} VARCHAR"))


def _ensure_nullable_image_url_column(sync_conn: Connection, table_name: str) -> None:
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


def _ensure_catalog_image_url_columns(sync_conn: Connection) -> None:
    """Add image_url to event, song, and pressitem on databases created earlier."""
    for table_name in ("event", "song", "pressitem"):
        _ensure_nullable_image_url_column(sync_conn, table_name)


def _ensure_song_lyrics_column(sync_conn: Connection) -> None:
    """Add the nullable lyrics column when the song table already exists.

    create_all does not alter an existing table. SQLite and PostgreSQL both
    accept ADD COLUMN lyrics TEXT, and older rows keep a NULL until seed
    writes the published text.
    """
    _add_column_if_missing(sync_conn, "song", "lyrics", "lyrics TEXT")


def _table_columns(sync_conn: Connection, table_name: str) -> set[str]:
    inspector = inspect(sync_conn)
    if table_name not in inspector.get_table_names():
        return set()
    return {column["name"] for column in inspector.get_columns(table_name)}


def _add_column_if_missing(
    sync_conn: Connection,
    table_name: str,
    column_name: str,
    ddl: str,
) -> None:
    columns = _table_columns(sync_conn, table_name)
    if not columns or column_name in columns:
        return
    quoted = f'"{table_name}"' if table_name == "user" else table_name
    sync_conn.execute(text(f"ALTER TABLE {quoted} ADD COLUMN {ddl}"))


def _ensure_forum_archive_schema(sync_conn: Connection) -> None:
    """Add VK archive columns and relax required password and author fields.

    create_all does not alter tables that already exist on the live database.
    SQLite test databases are created from the current models, so the ADD
    COLUMN statements are skipped there. PostgreSQL can drop NOT NULL on an
    existing column; SQLite cannot, and the test schema is already nullable.
    """
    _add_column_if_missing(sync_conn, "user", "display_name", "display_name VARCHAR")
    _add_column_if_missing(sync_conn, "user", "vk_user_id", "vk_user_id INTEGER")
    _add_column_if_missing(sync_conn, "thread", "source_url", "source_url VARCHAR")
    _add_column_if_missing(sync_conn, "thread", "vk_post_id", "vk_post_id INTEGER")
    _add_column_if_missing(sync_conn, "post", "author_name", "author_name VARCHAR")
    _add_column_if_missing(sync_conn, "post", "vk_user_id", "vk_user_id INTEGER")
    _add_column_if_missing(sync_conn, "post", "vk_comment_id", "vk_comment_id INTEGER")
    _add_column_if_missing(sync_conn, "post", "source_url", "source_url VARCHAR")
    _add_column_if_missing(sync_conn, "post", "parent_id", "parent_id INTEGER")
    _add_column_if_missing(sync_conn, "post", "edited_at", "edited_at TIMESTAMP")

    if sync_conn.dialect.name == "postgresql":
        if "hashed_password" in _table_columns(sync_conn, "user"):
            sync_conn.execute(text('ALTER TABLE "user" ALTER COLUMN hashed_password DROP NOT NULL'))
        if "author_id" in _table_columns(sync_conn, "post"):
            sync_conn.execute(text("ALTER TABLE post ALTER COLUMN author_id DROP NOT NULL"))

    if "vk_user_id" in _table_columns(sync_conn, "user"):
        sync_conn.execute(
            text('CREATE UNIQUE INDEX IF NOT EXISTS uq_user_vk_user_id ON "user" (vk_user_id)'),
        )
    if "vk_post_id" in _table_columns(sync_conn, "thread"):
        sync_conn.execute(
            text("CREATE UNIQUE INDEX IF NOT EXISTS uq_thread_vk_post_id ON thread (vk_post_id)"),
        )
    if "vk_comment_id" in _table_columns(sync_conn, "post"):
        sync_conn.execute(
            text("CREATE UNIQUE INDEX IF NOT EXISTS uq_post_vk_comment_id ON post (vk_comment_id)"),
        )


def _ensure_media_catalog_schema(sync_conn: Connection) -> None:
    """Add album_key when mediaitem already exists from an older deployment."""
    _add_column_if_missing(sync_conn, "mediaitem", "album_key", "album_key VARCHAR")


def _ensure_user_email_unique(sync_conn: Connection) -> None:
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


async def init_db() -> None:
    # Create tables if they don't exist (for dev/testing). In prod use alembic migrations.
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
        await conn.run_sync(_ensure_event_translation_place_columns)
        await conn.run_sync(_ensure_catalog_image_url_columns)
        await conn.run_sync(_ensure_song_lyrics_column)
        await conn.run_sync(_ensure_media_catalog_schema)
        await conn.run_sync(_ensure_user_email_unique)
        await conn.run_sync(_ensure_forum_archive_schema)
