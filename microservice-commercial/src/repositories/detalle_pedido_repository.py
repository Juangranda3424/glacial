from src.config.supabase import supabase
from src.models.detalle_pedido import DetallePedido, DetallePedidoCreate, DetallePedidoUpdate
from typing import Optional, List


class DetallePedidoRepository:
    TABLE = 'detallepedido'

    async def create(self, input: DetallePedidoCreate) -> DetallePedido:
        result = supabase.table(self.TABLE).insert(input.model_dump()).select().single().execute()
        if result.error:
            raise result.error
        return DetallePedido(**result.data)

    async def get_by_id(self, id: str) -> Optional[DetallePedido]:
        result = supabase.table(self.TABLE).select('*, producto(*)').eq('id_detalle', id).execute()
        if not result.data:
            return None
        return DetallePedido(**result.data[0])

    async def list_by_pedido(self, id_pedido: str) -> List[DetallePedido]:
        result = supabase.table(self.TABLE).select('*, producto(*)').eq('id_pedido', id_pedido).execute()
        if not result.data:
            return []
        return [DetallePedido(**item) for item in result.data]

    async def update(self, id: str, changes: DetallePedidoUpdate) -> DetallePedido:
        update_data = {k: v for k, v in changes.model_dump().items() if v is not None}
        result = supabase.table(self.TABLE).update(update_data).eq('id_detalle', id).select().single().execute()
        if result.error:
            raise result.error
        return DetallePedido(**result.data)

    async def delete(self, id: str) -> None:
        result = supabase.table(self.TABLE).delete().eq('id_detalle', id).execute()
        if result.error:
            raise result.error

    async def delete_by_pedido(self, id_pedido: str) -> None:
        result = supabase.table(self.TABLE).delete().eq('id_pedido', id_pedido).execute()
        if result.error:
            raise result.error


detalle_pedido_repository = DetallePedidoRepository()
