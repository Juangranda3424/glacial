from src.repositories.perfil_consumo_repository import perfil_consumo_repository
from src.models.perfil_consumo import PerfilConsumoCreate, PerfilConsumoUpdate
from src.models.common import Page
from src.errors.http_error import HttpError


class PerfilConsumoService:
    async def get_perfil(self, id: str):
        perfil = await perfil_consumo_repository.get_by_id(id)
        if not perfil:
            raise HttpError(404, "Perfil de consumo no encontrado")
        return perfil

    async def get_perfil_by_usuario(self, id_usuario: str):
        perfil = await perfil_consumo_repository.get_by_usuario(id_usuario)
        if not perfil:
            raise HttpError(404, "Perfil de consumo no encontrado para este usuario")
        return perfil

    async def list_perfiles(self, page: int = 1, limit: int = 20) -> Page:
        return await perfil_consumo_repository.list(page=page, limit=limit)

    async def create_perfil(self, input: PerfilConsumoCreate):
        # Verificar si ya existe perfil para el usuario
        existing = await perfil_consumo_repository.get_by_usuario(str(input.id_usuario))
        if existing:
            raise HttpError(409, "Ya existe un perfil de consumo para este usuario")
        return await perfil_consumo_repository.create(input)

    async def update_perfil(self, id: str, changes: PerfilConsumoUpdate):
        await self.get_perfil(id)
        return await perfil_consumo_repository.update(id, changes)

    async def update_perfil_by_usuario(self, id_usuario: str, changes: PerfilConsumoUpdate):
        # Crear si no existe
        existing = await perfil_consumo_repository.get_by_usuario(id_usuario)
        if not existing:
            raise HttpError(404, "Perfil de consumo no encontrado para este usuario")
        return await perfil_consumo_repository.update_by_usuario(id_usuario, changes)

    async def delete_perfil(self, id: str):
        await self.get_perfil(id)
        await perfil_consumo_repository.delete(id)


perfil_consumo_service = PerfilConsumoService()
