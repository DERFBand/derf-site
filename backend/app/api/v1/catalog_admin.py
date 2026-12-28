from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, status
from starlette.responses import Response

from app.api.deps import Superuser
from app.catalog_admin.bootstrap import apply_catalog_bootstrap
from app.catalog_admin.schemas import CatalogImportResult, CatalogResourcesRead
from app.catalog_admin.service import (
    CATALOG_RESOURCES,
    admin_create,
    admin_delete,
    admin_get,
    admin_list,
    admin_update,
)

router = APIRouter()


def _check_resource(resource: str) -> None:
    if resource not in CATALOG_RESOURCES:
        detail = "Unknown catalogue resource"
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)


@router.get("/catalog/resources", response_model=CatalogResourcesRead)
async def list_catalog_resources(_: Superuser) -> CatalogResourcesRead:
    return CatalogResourcesRead(resources=list(CATALOG_RESOURCES))


@router.post("/catalog/import", response_model=CatalogImportResult)
async def import_catalog_from_json(_: Superuser) -> CatalogImportResult:
    await apply_catalog_bootstrap()
    return CatalogImportResult()


@router.get("/catalog/{resource}")
async def get_catalog_collection(resource: str, _: Superuser) -> list[dict[str, Any]]:
    _check_resource(resource)
    return await admin_list(resource)


@router.post("/catalog/{resource}")
async def create_catalog_item(
    resource: str,
    payload: dict[str, Any],
    _: Superuser,
) -> dict[str, Any]:
    _check_resource(resource)
    return await admin_create(resource, payload)


@router.get("/catalog/{resource}/{item_id}")
async def get_catalog_item(
    resource: str,
    item_id: int,
    _: Superuser,
) -> dict[str, Any]:
    _check_resource(resource)
    item = await admin_get(resource, item_id)
    if item is None:
        detail = "Catalogue item not found"
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)
    return item


@router.patch("/catalog/{resource}/{item_id}")
async def update_catalog_item(
    resource: str,
    item_id: int,
    payload: dict[str, Any],
    _: Superuser,
) -> dict[str, Any]:
    _check_resource(resource)
    item = await admin_update(resource, item_id, payload)
    if item is None:
        detail = "Catalogue item not found"
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)
    return item


@router.delete("/catalog/{resource}/{item_id}")
async def delete_catalog_item(
    resource: str,
    item_id: int,
    _: Superuser,
) -> Response:
    _check_resource(resource)
    if not await admin_delete(resource, item_id):
        detail = "Catalogue item not found"
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
