from src.repositories.proveedor_repository import proveedor_repository
from src.models.proveedor import ProveedorCreate, ProveedorUpdate
from src.models.common import Page
from src.errors.http_error import HttpError


class ProveedorService:
    async def get_proveedor(self, id: str):
        proveedor = await proveedor_repository.get_by_id(id)
        if not proveedor:
            raise HttpError(404, "Proveedor no encontrado")
        return proveedor

    async def list_proveedores(self, page: int = 1, limit: int = 20, only_active: bool = False) -> Page:
        return await proveedor_repository.list(page=page, limit=limit, only_active=only_active)

    async def create_proveedor(self, input: ProveedorCreate):
        # Verificar si ya existe el RUC
        existing = await proveedor_repository.get_by_ruc(input.ruc_proveedor)
        if existing:
            raise HttpError(409, "Ya existe un proveedor con ese RUC")
        return await proveedor_repository.create(input)

    async def update_proveedor(self, id: str, changes: ProveedorUpdate):
        await self.get_proveedor(id)
        if changes.ruc_proveedor:
            existing = await proveedor_repository.get_by_ruc(changes.ruc_proveedor)
            if existing and str(existing.id_proveedor) != id:
                raise HttpError(409, "Ya existe un proveedor con ese RUC")
        return await proveedor_repository.update(id, changes)

    async def delete_proveedor(self, id: str):
        await self.get_proveedor(id)
        await proveedor_repository.delete(id)


proveedor_service = ProveedorService()
