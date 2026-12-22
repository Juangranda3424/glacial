from src.config.supabase import supabase
from src.models.pedido import Pedido, PedidoCreate, PedidoUpdate
from src.models.common import Page
from typing import Optional


class PedidoRepository:
    TABLE = 'pedido'

    async def create(self, input: PedidoCreate) -> Pedido:
        result = supabase.table(self.TABLE).insert(input.model_dump()).select().single().execute()
        if result.error:
            raise result.error
        return Pedido(**result.data)

    async def get_by_id(self, id: str) -> Optional[Pedido]:
        result = supabase.table(self.TABLE).select('*').eq('id_pedido', id).execute()
        if not result.data:
            return None
        return Pedido(**result.data[0])

    async def list(self, page: int = 1, limit: int = 20, id_cliente: Optional[str] = None, id_vendedor: Optional[str] = None, estado: Optional[str] = None) -> Page:
        from_val = (page - 1) * limit
        to_val = from_val + limit - 1

        query = supabase.table(self.TABLE).select('*', count='exact')
        if id_cliente:
            query = query.eq('id_usuario_cliente', id_cliente)
        if id_vendedor:
            query = query.eq('id_usuario_vendedor', id_vendedor)
        if estado:
            query = query.eq('estado_pedido', estado)

        result = query.range(from_val, to_val).order('fecha_pedido', ascending=False).execute()

        return Page(
            data=result.data,
            total=result.count or 0,
            page=page,
            limit=limit
        )

    async def update(self, id: str, changes: PedidoUpdate) -> Pedido:
        update_data = {k: v for k, v in changes.model_dump().items() if v is not None}
        result = supabase.table(self.TABLE).update(update_data).eq('id_pedido', id).select().single().execute()
        if result.error:
            raise result.error
        return Pedido(**result.data)

    async def confirmar(self, id: str, dias_expiracion: int = 7) -> Pedido:
        """Confirma de forma atómica mediante la RPC de base de datos."""
        result = supabase.rpc(
            'fn_confirmar_pedido',
            {'p_id_pedido': id, 'p_dias_expiracion': dias_expiracion},
        ).execute()
        if result.error:
            raise result.error
        return Pedido(**result.data)

    async def delete(self, id: str) -> None:
        result = supabase.table(self.TABLE).delete().eq('id_pedido', id).execute()
        if result.error:
            raise result.error


pedido_repository = PedidoRepository()
