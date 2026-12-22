from src.services.solicitud_service import solicitud_service
from src.dtos.solicitud import SolicitudReabastecimientoCreateDTO, SolicitudReabastecimientoUpdateDTO


async def list_solicitudes(page: int = 1, limit: int = 20, id_proveedor: str = None, estado: str = None, payload=None):
    if 'ADMIN' not in payload.roles and 'BODEGUERO' not in payload.roles:
        id_proveedor = None
    return await solicitud_service.list_solicitudes(page=page, limit=limit, id_proveedor=id_proveedor, estado=estado)


async def get_solicitud(id: str):
    return await solicitud_service.get_solicitud(id)


async def create_solicitud(input: SolicitudReabastecimientoCreateDTO):
    return await solicitud_service.create_solicitud(input)


async def update_solicitud(id: str, input: SolicitudReabastecimientoUpdateDTO):
    return await solicitud_service.update_solicitud(id, input)


async def delete_solicitud(id: str):
    await solicitud_service.delete_solicitud(id)
