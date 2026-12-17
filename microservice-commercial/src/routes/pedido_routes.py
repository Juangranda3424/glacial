from fastapi import APIRouter, Depends, Query
from src.controllers.pedido_controller import *
from src.dtos.pedido import PedidoCreateDTO, PedidoUpdateDTO
from src.middlewares.auth import verify_token, has_role
from typing import Optional

router = APIRouter(prefix="/api/pedidos", tags=["Pedidos"])
router.dependencies = [Depends(verify_token)]


@router.get(
    "/",
    summary="Listar pedidos",
    description="Obtiene una lista paginada de pedidos. Los CLIENTE solo ven sus propios pedidos, los VENDEDORES solo ven los pedidos donde asignados."
)
async def list(
    page: int = Query(1, ge=1, description="Número de página"),
    limit: int = Query(20, ge=1, le=100, description="Registros por página (máximo 100)"),
    id_cliente: Optional[str] = Query(None, description="Filtrar por cliente"),
    id_vendedor: Optional[str] = Query(None, description="Filtrar por vendedor"),
    estado: Optional[str] = Query(None, description="Filtrar por estado del pedido"),
    payload = Depends(verify_token)
):
    return await list_pedidos(page=page, limit=limit, id_cliente=id_cliente, id_vendedor=id_vendedor, estado=estado, payload=payload)


@router.get(
    "/{id}",
    summary="Obtener pedido por ID",
    description="Obtiene los detalles de un pedido específico con sus detalles."
)
async def get(id: str):
    return await get_pedido(id)


@router.post(
    "/",
    summary="Crear pedido",
    description="Crea un nuevo pedido con sus detalles. El cliente o vendedor se asigna automáticamente según el rol del usuario."
)
async def create(input: PedidoCreateDTO, payload = Depends(verify_token)):
    return await create_pedido(input, payload)


@router.patch(
    "/{id}",
    summary="Actualizar pedido",
    description="Actualiza parcialmente un pedido existente. ADMIN y VENDEDOR pueden editar cualquier pedido; BODEGUERO solo el estado; CLIENTE solo su propio pedido (confirmarlo o ajustar el total)."
)
async def update(id: str, input: PedidoUpdateDTO, payload = Depends(verify_token)):
    return await update_pedido(id, input, payload)


@router.delete(
    "/{id}",
    summary="Eliminar pedido",
    description="Elimina un pedido por su ID. Requiere rol ADMIN.",
    dependencies=[Depends(has_role(['ADMIN']))]
)
async def delete(id: str):
    await delete_pedido(id)
