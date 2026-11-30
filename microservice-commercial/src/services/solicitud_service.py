from src.repositories.solicitud_repository import solicitud_repository
from src.models.solicitud import SolicitudReabastecimientoCreate, SolicitudReabastecimientoUpdate
from src.models.common import Page
from src.errors.http_error import HttpError


class SolicitudService:
    async def get_solicitud(self, id: str):
        solicitud = await solicitud_repository.get_by_id(id)
        if not solicitud:
            raise HttpError(404, "Solicitud de reabastecimiento no encontrada")
        return solicitud

    async def list_solicitudes(self, page: int = 1, limit: int = 20, id_proveedor: str = None, estado: str = None) -> Page:
        return await solicitud_repository.list(page=page, limit=limit, id_proveedor=id_proveedor, estado=estado)

    async def create_solicitud(self, input: SolicitudReabastecimientoCreate):
        return await solicitud_repository.create(input)

    async def update_solicitud(self, id: str, changes: SolicitudReabastecimientoUpdate):
        await self.get_solicitud(id)
        return await solicitud_repository.update(id, changes)

    async def delete_solicitud(self, id: str):
        await self.get_solicitud(id)
        await solicitud_repository.delete(id)


solicitud_service = SolicitudService()
