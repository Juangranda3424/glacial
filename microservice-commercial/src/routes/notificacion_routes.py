from fastapi import APIRouter, Depends, Query
from src.controllers.notificacion_controller import *
from src.dtos.notificacion import NotificacionRecompraCreateDTO, NotificacionRecompraUpdateDTO
from src.middlewares.auth import verify_token, has_role
from typing import Optional

router = APIRouter(prefix="/api/notificaciones", tags=["Notificaciones"])
router.dependencies = [Depends(verify_token)]


@router.get(
    "/",
    summary="Listar notificaciones de recompra",
    description="Obtiene una lista paginada de notificaciones de recompra. Los usuarios que no son ADMIN solo ven sus propias notificaciones."
)
async def list(
    page: int = Query(1, ge=1, description="Número de página"),
    limit: int = Query(20, ge=1, le=100, description="Registros por página (máximo 100)"),
    id_usuario: Optional[str] = Query(None, description="Filtrar por usuario"),
    payload = Depends(verify_token)
):
    return await list_notificaciones(page=page, limit=limit, id_usuario=id_usuario, payload=payload)


@router.get(
    "/{id}",
    summary="Obtener notificación por ID",
    description="Obtiene los detalles de una notificación de recompra específica por su ID."
)
async def get(id: str):
    return await get_notificacion(id)


@router.post(
    "/",
    summary="Crear notificación de recompra",
    description="Crea una nueva notificación de recompra. Requiere rol ADMIN.",
    dependencies=[Depends(has_role(['ADMIN']))]
)
async def create(input: NotificacionRecompraCreateDTO):
    return await create_notificacion(input)


@router.patch(
    "/{id}",
    summary="Actualizar notificación de recompra",
    description="Actualiza parcialmente una notificación de recompra existente. Requiere rol ADMIN.",
    dependencies=[Depends(has_role(['ADMIN']))]
)
async def update(id: str, input: NotificacionRecompraUpdateDTO):
    return await update_notificacion(id, input)


@router.delete(
    "/{id}",
    summary="Eliminar notificación de recompra",
    description="Elimina una notificación de recompra por su ID. Requiere rol ADMIN.",
    dependencies=[Depends(has_role(['ADMIN']))]
)
async def delete(id: str):
    await delete_notificacion(id)
