from src.services.proveedor_service import proveedor_service
from src.dtos.proveedor import ProveedorCreateDTO, ProveedorUpdateDTO


async def list_proveedores(page: int = 1, limit: int = 20, only_active: bool = False, payload=None):
    if not any(role in payload.roles for role in ['ADMIN', 'BODEGUERO']):
        only_active = True
    return await proveedor_service.list_proveedores(page=page, limit=limit, only_active=only_active)


async def get_proveedor(id: str):
    return await proveedor_service.get_proveedor(id)


async def create_proveedor(input: ProveedorCreateDTO):
    return await proveedor_service.create_proveedor(input)


async def update_proveedor(id: str, input: ProveedorUpdateDTO):
    return await proveedor_service.update_proveedor(id, input)


async def delete_proveedor(id: str):
    await proveedor_service.delete_proveedor(id)
