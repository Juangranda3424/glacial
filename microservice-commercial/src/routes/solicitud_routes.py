from fastapi import APIRouter, Depends, Query
from src.controllers.solicitud_controller import *
from src.dtos.solicitud import SolicitudReabastecimientoCreateDTO, SolicitudReabastecimientoUpdateDTO
from src.middlewares.auth import verify_token, has_role
from typing import Optional

router = APIRouter(prefix="/api/solicitudes-reabastecimiento", tags=["Solicitudes de Reabastecimiento"])
router.dependencies = [Depends(verify_token)]


@router.get(
    "/",
    summary="Listar solicitudes de reabastecimiento",
    description="Obtiene una lista paginada de solicitudes de reabastecimiento. Los usuarios que no son ADMIN o BODEGUERO no pueden filtrar por proveedor."
)
async def list(
    page: int = Query(1, ge=1, description="Número de página"),
    limit: int = Query(20, ge=1, le=100, description="Registros por página (máximo 100)"),
    id_proveedor: Optional[str] = Query(None, description="Filtrar por proveedor"),
    estado: Optional[str] = Query(None, description="Filtrar por estado de solicitud"),
    payload = Depends(verify_token)
):
    return await list_solicitudes(page=page, limit=limit, id_proveedor=id_proveedor, estado=estado, payload=payload)


@router.get(
    "/{id}",
    summary="Obtener solicitud por ID",
    description="Obtiene los detalles de una solicitud de reabastecimiento específica por su ID."
)
async def get(id: str):
    return await get_solicitud(id)


@router.post(
    "/",
    summary="Crear solicitud de reabastecimiento",
    description="Crea una nueva solicitud de reabastecimiento. Requiere rol ADMIN o BODEGUERO.",
    dependencies=[Depends(has_role(['ADMIN', 'BODEGUERO']))]
)
async def create(input: SolicitudReabastecimientoCreateDTO):
    return await create_solicitud(input)


@router.patch(
    "/{id}",
    summary="Actualizar solicitud de reabastecimiento",
    description="Actualiza parcialmente una solicitud de reabastecimiento existente. Requiere rol ADMIN o BODEGUERO.",
    dependencies=[Depends(has_role(['ADMIN', 'BODEGUERO']))]
)
async def update(id: str, input: SolicitudReabastecimientoUpdateDTO):
    return await update_solicitud(id, input)


@router.delete(
    "/{id}",
    summary="Eliminar solicitud de reabastecimiento",
    description="Elimina una solicitud de reabastecimiento por su ID. Requiere rol ADMIN.",
    dependencies=[Depends(has_role(['ADMIN']))]
)
async def delete(id: str):
    await delete_solicitud(id)
