from src.repositories.notificacion_repository import notificacion_repository
from src.models.notificacion import NotificacionRecompraCreate, NotificacionRecompraUpdate
from src.models.common import Page
from src.errors.http_error import HttpError


class NotificacionService:
    async def get_notificacion(self, id: str):
        notificacion = await notificacion_repository.get_by_id(id)
        if not notificacion:
            raise HttpError(404, "Notificación no encontrada")
        return notificacion

    async def list_notificaciones(self, page: int = 1, limit: int = 20, id_usuario: str = None) -> Page:
        return await notificacion_repository.list(page=page, limit=limit, id_usuario=id_usuario)

    async def create_notificacion(self, input: NotificacionRecompraCreate):
        return await notificacion_repository.create(input)

    async def update_notificacion(self, id: str, changes: NotificacionRecompraUpdate):
        await self.get_notificacion(id)
        return await notificacion_repository.update(id, changes)

    async def delete_notificacion(self, id: str):
        await self.get_notificacion(id)
        await notificacion_repository.delete(id)


notificacion_service = NotificacionService()
