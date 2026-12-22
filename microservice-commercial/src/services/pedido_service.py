from src.config.supabase import supabase
from src.repositories.pedido_repository import pedido_repository
from src.repositories.detalle_pedido_repository import detalle_pedido_repository
from src.models.pedido import PedidoCreate, PedidoUpdate
from src.models.detalle_pedido import DetallePedidoCreate
from src.models.common import Page
from src.errors.http_error import HttpError
from typing import List, Optional


# Códigos de error de la RPC fn_confirmar_pedido
CONFIRMAR_ERRORES = {
    'GL010': 'Pedido no encontrado',
    'GL011': 'El pedido ya fue confirmado o no puede confirmarse',
    'GL012': 'El borrador expiró. Vuelve a generarlo antes de confirmar.',
    'GL013': 'Uno de los productos del pedido no está disponible',
    'GL014': 'Stock insuficiente para confirmar el pedido',
}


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

    async def _validar_stock_detalles(self, detalles: List[DetallePedidoCreate]) -> None:
        """Bloquea cantidades mayores al stock real antes de guardar el pedido."""
        for detalle in detalles:
            result = (
                supabase.table('producto')
                .select('id_producto, nombre, stock_actual, estado')
                .eq('id_producto', str(detalle.id_producto))
                .limit(1)
                .execute()
            )
            if not result.data:
                raise HttpError(409, f"Producto {detalle.id_producto} no encontrado")

            producto = result.data[0]
            nombre = producto.get('nombre') or str(detalle.id_producto)
            if producto.get('estado') is False:
                raise HttpError(409, f"El producto {nombre} no está disponible")

            stock = int(producto.get('stock_actual') or 0)
            if detalle.cantidad > stock:
                raise HttpError(
                    409,
                    f"Stock insuficiente para {nombre}. Disponible: {stock}, solicitado: {detalle.cantidad}",
                )

    async def create_pedido(self, input: PedidoCreate, detalles: List[DetallePedidoCreate]):
        await self._validar_stock_detalles(detalles)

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
        pedido_actualizado = await pedido_repository.update(
            str(pedido.id_pedido), PedidoUpdate(total=total_calculado)
        )

        return {**pedido_actualizado.model_dump(), 'detalles': detalles_creados}

    async def update_pedido(self, id: str, changes: PedidoUpdate):
        await self.get_pedido(id)
        return await pedido_repository.update(id, changes)

    async def confirmar_pedido(self, id: str, total: Optional[float] = None):
        """
        Confirma el pedido con stock real. La RPC descuenta el stock y registra
        el movimiento en una sola transacción; si falla, no descuenta nada.
        """
        await self.get_pedido(id)

        if total is not None:
            await pedido_repository.update(id, PedidoUpdate(total=total))

        try:
            pedido = await pedido_repository.confirmar(id)
        except Exception as exc:
            code = getattr(exc, 'code', None)
            mensaje = getattr(exc, 'message', None) or str(exc)
            if code == 'GL014':
                raise HttpError(409, mensaje or CONFIRMAR_ERRORES['GL014']) from exc
            raise HttpError(409, CONFIRMAR_ERRORES.get(code, mensaje or 'No se pudo confirmar el pedido')) from exc

        detalles = await detalle_pedido_repository.list_by_pedido(id)
        return {**pedido.model_dump(), 'detalles': detalles}

    async def delete_pedido(self, id: str):
        await self.get_pedido(id)
        # Primero eliminar detalles
        await detalle_pedido_repository.delete_by_pedido(id)
        # Luego eliminar pedido
        await pedido_repository.delete(id)


pedido_service = PedidoService()
