"""Home page press strip ordering (editorial rule).

The full press list stays newest-first. On the home page, external interviews
and reviews lead when the catalogue contains any; own VK longreads fill remaining
slots after those.
"""

from __future__ import annotations

from typing import Any

_HOME_PRESS_LIMIT = 4
_VK_SOURCE = "VK"
_EXTERNAL_PRESS_KINDS = frozenset({"interview", "review"})


def _is_vk_article(item: dict[str, Any]) -> bool:
    return item.get("kind") == "article" and item.get("source") == _VK_SOURCE


def _is_external_press_feature(item: dict[str, Any]) -> bool:
    if item.get("source") == _VK_SOURCE:
        return False
    return item.get("kind") in _EXTERNAL_PRESS_KINDS


def select_home_press_items(
    items: list[dict[str, Any]],
    *,
    limit: int = _HOME_PRESS_LIMIT,
) -> list[dict[str, Any]]:
    """Return up to ``limit`` press rows for the home highlights strip.

    Args:
        items: Press rows sorted by ``published_at`` descending (as from
            ``list_press_items``).
        limit: Maximum number of items for the home strip.

    Returns:
        A subsequence of ``items``. When any external interview or review exists,
        those rows come first (preserving date order), then other non-VK-article
        rows, then VK articles. With no external features, the first ``limit``
        rows are returned unchanged.
    """
    if not items:
        return []
    if not any(_is_external_press_feature(item) for item in items):
        return items[:limit]

    external: list[dict[str, Any]] = []
    vk_articles: list[dict[str, Any]] = []
    for item in items:
        if _is_external_press_feature(item):
            external.append(item)
        elif _is_vk_article(item):
            vk_articles.append(item)
    external_ids = {id(row) for row in external}
    vk_ids = {id(row) for row in vk_articles}
    middle = [item for item in items if id(item) not in external_ids and id(item) not in vk_ids]
    return (external + middle + vk_articles)[:limit]
