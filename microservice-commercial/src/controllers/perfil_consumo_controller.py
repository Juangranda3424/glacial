from src.services.perfil_consumo_service import perfil_consumo_service
from src.dtos.perfil_consumo import PerfilConsumoCreateDTO, PerfilConsumoUpdateDTO


async def list_perfiles(page: int = 1, limit: int = 20):
    return await perfil_consumo_service.list_perfiles(page=page, limit=limit)


async def get_my_perfil(payload):
    return await perfil_consumo_service.get_perfil_by_usuario(payload.sub)


async def get_perfil(id: str):
    return await perfil_consumo_service.get_perfil(id)


async def create_perfil(input: PerfilConsumoCreateDTO):
    return await perfil_consumo_service.create_perfil(input)


async def update_my_perfil(input: PerfilConsumoUpdateDTO, payload):
    return await perfil_consumo_service.update_perfil_by_usuario(payload.sub, input)


async def update_perfil(id: str, input: PerfilConsumoUpdateDTO):
    return await perfil_consumo_service.update_perfil(id, input)


async def delete_perfil(id: str):
    await perfil_consumo_service.delete_perfil(id)


async def generar_sugerencias():
    return await perfil_consumo_service.generar_sugerencias_semanales()
