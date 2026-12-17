from fastapi import APIRouter, Depends, Query
from src.controllers.perfil_consumo_controller import *
from src.dtos.perfil_consumo import PerfilConsumoCreateDTO, PerfilConsumoUpdateDTO
from src.middlewares.auth import verify_token, has_role

router = APIRouter(prefix="/api/perfiles-consumo", tags=["Perfiles de Consumo"])
router.dependencies = [Depends(verify_token)]


@router.get(
    "/",
    summary="Listar perfiles de consumo",
    description="Obtiene una lista paginada de perfiles de consumo. Requiere rol ADMIN."
)
async def list(
    page: int = Query(1, ge=1, description="N?mero de p?gina"),
    limit: int = Query(20, ge=1, le=100, description="Registros por p?gina (m?ximo 100)")
):
    return await list_perfiles(page=page, limit=limit)


@router.get(
    "/me",
    summary="Obtener mi perfil de consumo",
    description="Obtiene el perfil de consumo del usuario autenticado."
)
async def me(payload = Depends(verify_token)):
    return await get_my_perfil(payload)


@router.post(
    "/generar-sugerencias",
    summary="Generar sugerencias semanales de recompra",
    description="Calcula Fc/FEA para clientes y genera notificaciones semanales para vendedor o gerente. Requiere rol ADMIN.",
    dependencies=[Depends(has_role(['ADMIN']))]
)
async def generar_sugerencias_semanales():
    return await generar_sugerencias()


@router.get(
    "/{id}",
    summary="Obtener perfil por ID",
    description="Obtiene los detalles de un perfil de consumo espec?fico por su ID."
)
async def get(id: str):
    return await get_perfil(id)


@router.post(
    "/",
    summary="Crear perfil de consumo",
    description="Crea un nuevo perfil de consumo. Requiere rol ADMIN.",
    dependencies=[Depends(has_role(['ADMIN']))]
)
async def create(input: PerfilConsumoCreateDTO):
    return await create_perfil(input)


@router.patch(
    "/me",
    summary="Actualizar mi perfil de consumo",
    description="Actualiza el perfil de consumo del usuario autenticado."
)
async def update_me(input: PerfilConsumoUpdateDTO, payload = Depends(verify_token)):
    return await update_my_perfil(input, payload)


@router.patch(
    "/{id}",
    summary="Actualizar perfil de consumo",
    description="Actualiza parcialmente un perfil de consumo existente. Requiere rol ADMIN.",
    dependencies=[Depends(has_role(['ADMIN']))]
)
async def update(id: str, input: PerfilConsumoUpdateDTO):
    return await update_perfil(id, input)


@router.delete(
    "/{id}",
    summary="Eliminar perfil de consumo",
    description="Elimina un perfil de consumo por su ID. Requiere rol ADMIN.",
    dependencies=[Depends(has_role(['ADMIN']))]
)
async def delete(id: str):
    await delete_perfil(id)
