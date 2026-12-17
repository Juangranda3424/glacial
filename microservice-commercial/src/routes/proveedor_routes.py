from fastapi import APIRouter, Depends, Query
from src.controllers.proveedor_controller import *
from src.dtos.proveedor import ProveedorCreateDTO, ProveedorUpdateDTO
from src.middlewares.auth import verify_token, has_role

router = APIRouter(prefix="/api/proveedores", tags=["Proveedores"])
router.dependencies = [Depends(verify_token)]


@router.get(
    "/",
    summary="Listar proveedores",
    description="Obtiene una lista paginada de proveedores. Los usuarios que no son ADMIN o BODEGUERO solo ven proveedores activos."
)
async def list(
    page: int = Query(1, ge=1, description="Número de página"),
    limit: int = Query(20, ge=1, le=100, description="Registros por página (máximo 100)"),
    only_active: bool = Query(False, description="Filtrar solo proveedores activos"),
    payload = Depends(verify_token)
):
    return await list_proveedores(page=page, limit=limit, only_active=only_active, payload=payload)


@router.get(
    "/{id}",
    summary="Obtener proveedor por ID",
    description="Obtiene los detalles de un proveedor específico por su ID."
)
async def get(id: str):
    return await get_proveedor(id)


@router.post(
    "/",
    summary="Crear proveedor",
    description="Crea un nuevo proveedor. Requiere rol ADMIN o BODEGUERO.",
    dependencies=[Depends(has_role(['ADMIN', 'BODEGUERO']))]
)
async def create(input: ProveedorCreateDTO):
    return await create_proveedor(input)


@router.patch(
    "/{id}",
    summary="Actualizar proveedor",
    description="Actualiza parcialmente un proveedor existente. Requiere rol ADMIN o BODEGUERO.",
    dependencies=[Depends(has_role(['ADMIN', 'BODEGUERO']))]
)
async def update(id: str, input: ProveedorUpdateDTO):
    return await update_proveedor(id, input)


@router.delete(
    "/{id}",
    summary="Eliminar proveedor",
    description="Elimina un proveedor por su ID. Requiere rol ADMIN o BODEGUERO.",
    dependencies=[Depends(has_role(['ADMIN', 'BODEGUERO']))]
)
async def delete(id: str):
    await delete_proveedor(id)
