"""Public entrypoint to upsert catalogue content from JSON bootstrap files."""

from __future__ import annotations

from app.catalog_admin.bootstrap import apply_catalog_bootstrap


async def seed_default_content() -> None:
    """Upsert the public catalogue via the admin catalogue layer (JSON bootstrap)."""
    await apply_catalog_bootstrap()
