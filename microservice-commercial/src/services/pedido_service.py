from src.repositories.pedido_repository import pedido_repository
from src.repositories.detalle_pedido_repository import detalle_pedido_repository
from src.models.pedido import PedidoCreate, PedidoUpdate
from src.models.detalle_pedido import DetallePedidoCreate
from src.models.common import Page
from src.errors.http_error import HttpError
from typing import List


class PedidoService:
    async def get_pedido(self, id: str):
        pedido = await pedido_repository.get_by_id(id)
        if not pedido:
            raise HttpError(404, "Pedido no encontrado")
        # Obtener detalles
        detalles = await detalle_pedido_repository.list_by_pedido(id)
        return {**pedido.model_dump(), 'detalles': detalles}

    async def list_pedidos(self, page: int = 1, limit: int = 20, id_cliente: str = None, id_vendedor: str = None, estado: str = None) -> Page:
        return await pedido_repository.list(page=page, limit=limit, id_cliente=id_cliente, id_vendedor=id_vendedor, estado=estado)

    async def create_pedido(self, input: PedidoCreate, detalles: List[DetallePedidoCreate]):
        # Crear pedido
        pedido = await pedido_repository.create(input)

        # Crear detalles
        detalles_creados = []
        total_calculado = 0.0
        for detalle in detalles:
            detalle.id_pedido = pedido.id_pedido
            detalle.subtotal = detalle.cantidad * detalle.precio_unitario
            total_calculado += detalle.subtotal
            detalle_creado = await detalle_pedido_repository.create(detalle)
            detalles_creados.append(detalle_creado)

        # Actualizar total del pedido
        from src.models.pedido import PedidoUpdate
        pedido_actualizado = await pedido_repository.update(str(pedido.id_pedido), PedidoUpdate(total=total_calculado))

        return {**pedido_actualizado.model_dump(), 'detalles': detalles_creados}

    async def update_pedido(self, id: str, changes: PedidoUpdate):
        await self.get_pedido(id)
        return await pedido_repository.update(id, changes)

    async def delete_pedido(self, id: str):
        await self.get_pedido(id)
        # Primero eliminar detalles
        await detalle_pedido_repository.delete_by_pedido(id)
        # Luego eliminar pedido
        await pedido_repository.delete(id)


pedido_service = PedidoService()
