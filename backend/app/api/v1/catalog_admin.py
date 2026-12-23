from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.catalog_admin.bootstrap import apply_catalog_bootstrap
from app.catalog_admin.schemas import CatalogImportResult, CatalogResourcesRead
from app.catalog_admin.service import CATALOG_RESOURCES, admin_create, admin_delete, admin_get, admin_list, admin_update
from app.core.security import get_current_superuser
from app.models import User

router = APIRouter()


def _check_resource(resource: str) -> None:
    if resource not in CATALOG_RESOURCES:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unknown catalogue resource")


@router.get("/catalog/resources", response_model=CatalogResourcesRead)
async def list_catalog_resources(_: User = Depends(get_current_superuser)):
    return CatalogResourcesRead(resources=list(CATALOG_RESOURCES))


@router.post("/catalog/import", response_model=CatalogImportResult)
async def import_catalog_from_json(_: User = Depends(get_current_superuser)):
    await apply_catalog_bootstrap()
    return CatalogImportResult()


@router.get("/catalog/{resource}")
async def get_catalog_collection(resource: str, _: User = Depends(get_current_superuser)) -> list[dict[str, Any]]:
    _check_resource(resource)
    return await admin_list(resource)


@router.post("/catalog/{resource}")
async def create_catalog_item(
    resource: str,
    payload: dict[str, Any],
    _: User = Depends(get_current_superuser),
) -> dict[str, Any]:
    _check_resource(resource)
    return await admin_create(resource, payload)


@router.get("/catalog/{resource}/{item_id}")
async def get_catalog_item(
    resource: str,
    item_id: int,
    _: User = Depends(get_current_superuser),
) -> dict[str, Any]:
    _check_resource(resource)
    item = await admin_get(resource, item_id)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Catalogue item not found")
    return item


@router.patch("/catalog/{resource}/{item_id}")
async def update_catalog_item(
    resource: str,
    item_id: int,
    payload: dict[str, Any],
    _: User = Depends(get_current_superuser),
) -> dict[str, Any]:
    _check_resource(resource)
    item = await admin_update(resource, item_id, payload)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Catalogue item not found")
    return item


@router.delete("/catalog/{resource}/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_catalog_item(
    resource: str,
    item_id: int,
    _: User = Depends(get_current_superuser),
):
    _check_resource(resource)
    if not await admin_delete(resource, item_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Catalogue item not found")