from src.services.pedido_service import pedido_service
from src.dtos.pedido import PedidoCreateDTO, PedidoUpdateDTO
from src.errors.http_error import HttpError


async def list_pedidos(page: int = 1, limit: int = 20, id_cliente: str = None, id_vendedor: str = None, estado: str = None, payload=None):
    if 'CLIENTE' in payload.roles:
        id_cliente = payload.sub
    elif 'VENDEDOR' in payload.roles:
        id_vendedor = payload.sub
    return await pedido_service.list_pedidos(page=page, limit=limit, id_cliente=id_cliente, id_vendedor=id_vendedor, estado=estado)


async def get_pedido(id: str):
    return await pedido_service.get_pedido(id)


async def create_pedido(input: PedidoCreateDTO, payload):
    if 'CLIENTE' in payload.roles:
        input.id_usuario_cliente = payload.sub
    elif 'VENDEDOR' in payload.roles:
        input.id_usuario_vendedor = payload.sub
    return await pedido_service.create_pedido(input, input.detalles)


async def update_pedido(id: str, input: PedidoUpdateDTO):
    return await pedido_service.update_pedido(id, input)


async def delete_pedido(id: str):
    await pedido_service.delete_pedido(id)
