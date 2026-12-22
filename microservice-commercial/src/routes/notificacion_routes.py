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


@router.post(
    "/enviar-recordatorios",
    summary="Enviar recordatorios automáticos de recompra",
    description="Envía recordatorios cuando hoy >= FEA - 3 días, con productos recurrentes y enlace al carrito. Rebotes se aíslan y los fallos temporales se reintentan hasta 3 veces. Requiere rol ADMIN.",
    dependencies=[Depends(has_role(['ADMIN']))]
)
async def enviar_recordatorios_manual():
    return await enviar_recordatorios()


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
    description="Crea una nueva notificación de recompra. Requiere rol ADMIN o VENDEDOR.",
    dependencies=[Depends(has_role(['ADMIN', 'VENDEDOR']))]
)
async def create(input: NotificacionRecompraCreateDTO):
    return await create_notificacion(input)


@router.patch(
    "/{id}",
    summary="Actualizar notificación de recompra",
    description="ADMIN puede actualizar cualquier notificación. El dueño solo puede cambiar el estado de envío (por ejemplo, marcarla como leída)."
)
async def update(id: str, input: NotificacionRecompraUpdateDTO, payload = Depends(verify_token)):
    return await update_notificacion(id, input, payload)


@router.delete(
    "/{id}",
    summary="Eliminar notificación de recompra",
    description="Elimina una notificación de recompra por su ID. Requiere rol ADMIN.",
    dependencies=[Depends(has_role(['ADMIN']))]
)
async def delete(id: str):
    await delete_notificacion(id)
