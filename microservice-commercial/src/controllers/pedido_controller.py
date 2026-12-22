from src.services.pedido_service import pedido_service
from src.dtos.pedido import PedidoCreateDTO, PedidoUpdateDTO
from src.errors.http_error import HttpError

# Roles que pueden editar cualquier pedido
FULL_EDITORS = ('ADMIN', 'VENDEDOR')
# Estados que un CLIENTE puede asignar a su propio pedido
CLIENT_ALLOWED_STATES = ('confirmado', 'borrador')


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


async def update_pedido(id: str, input: PedidoUpdateDTO, payload):
    pedido = await pedido_service.get_pedido(id)
    confirmando = bool(input.estado_pedido and input.estado_pedido.lower() == 'confirmado')

    if any(role in payload.roles for role in FULL_EDITORS):
        if confirmando:
            return await pedido_service.confirmar_pedido(id, input.total)
        return await pedido_service.update_pedido(id, input)

    if 'BODEGUERO' in payload.roles:
        # El bodeguero solo cambia el estado (por ejemplo, al despachar)
        if not input.estado_pedido:
            raise HttpError(400, "Debes indicar el estado del pedido")
        if confirmando:
            raise HttpError(403, "Solo el cliente o un administrador puede confirmar el pedido")
        return await pedido_service.update_pedido(
            id, PedidoUpdateDTO(estado_pedido=input.estado_pedido)
        )

    if 'CLIENTE' in payload.roles:
        if str(pedido['id_usuario_cliente']) != payload.sub:
            raise HttpError(403, "No puedes modificar un pedido que no es tuyo")
        if input.estado_pedido and input.estado_pedido.lower() not in CLIENT_ALLOWED_STATES:
            raise HttpError(403, "Solo puedes confirmar tu pedido")
        if confirmando:
            # Validación real de stock y descuento atómico en base de datos
            return await pedido_service.confirmar_pedido(id, input.total)
        return await pedido_service.update_pedido(
            id,
            PedidoUpdateDTO(estado_pedido=input.estado_pedido, total=input.total),
        )

    raise HttpError(403, "No tienes permisos para realizar esta acción")


async def delete_pedido(id: str):
    await pedido_service.delete_pedido(id)
