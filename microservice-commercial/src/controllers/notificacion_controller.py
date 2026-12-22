from src.services.notificacion_service import notificacion_service
from src.services.recordatorio_service import recordatorio_service
from src.dtos.notificacion import NotificacionRecompraCreateDTO, NotificacionRecompraUpdateDTO
from src.errors.http_error import HttpError


async def list_notificaciones(page: int = 1, limit: int = 20, id_usuario: str = None, payload=None):
    if 'ADMIN' not in payload.roles:
        id_usuario = payload.sub
    return await notificacion_service.list_notificaciones(page=page, limit=limit, id_usuario=id_usuario)


async def get_notificacion(id: str):
    return await notificacion_service.get_notificacion(id)


async def create_notificacion(input: NotificacionRecompraCreateDTO):
    return await notificacion_service.create_notificacion(input)


async def update_notificacion(id: str, input: NotificacionRecompraUpdateDTO, payload):
    if 'ADMIN' not in payload.roles:
        notificacion = await notificacion_service.get_notificacion(id)
        if str(notificacion.id_usuario) != payload.sub:
            raise HttpError(403, "No puedes modificar una notificación que no es tuya")
        if not input.estado_envio:
            raise HttpError(400, "Debes indicar el nuevo estado de envío")
        # El dueño solo puede cambiar el estado (por ejemplo, marcarla como leída)
        input = NotificacionRecompraUpdateDTO(estado_envio=input.estado_envio)
    return await notificacion_service.update_notificacion(id, input)


async def delete_notificacion(id: str):
    await notificacion_service.delete_notificacion(id)


async def enviar_recordatorios():
    return await recordatorio_service.enviar_recordatorios()
