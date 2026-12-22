from src.config.supabase import supabase
from src.models.notificacion import NotificacionRecompra, NotificacionRecompraCreate, NotificacionRecompraUpdate
from src.models.common import Page
from typing import Optional


class NotificacionRepository:
    TABLE = 'notificacionrecompra'

    async def create(self, input: NotificacionRecompraCreate) -> NotificacionRecompra:
        result = supabase.table(self.TABLE).insert(input.model_dump()).select().single().execute()
        if result.error:
            raise result.error
        return NotificacionRecompra(**result.data)

    async def get_by_id(self, id: str) -> Optional[NotificacionRecompra]:
        result = supabase.table(self.TABLE).select('*').eq('id_notificacion', id).execute()
        if not result.data:
            return None
        return NotificacionRecompra(**result.data[0])

    async def list(self, page: int = 1, limit: int = 20, id_usuario: Optional[str] = None) -> Page:
        from_val = (page - 1) * limit
        to_val = from_val + limit - 1

        query = supabase.table(self.TABLE).select('*', count='exact')
        if id_usuario:
            query = query.eq('id_usuario', id_usuario)

        result = query.range(from_val, to_val).order('fecha_envio', ascending=False).execute()

        return Page(
            data=result.data,
            total=result.count or 0,
            page=page,
            limit=limit
        )

    async def update(self, id: str, changes: NotificacionRecompraUpdate) -> NotificacionRecompra:
        update_data = {k: v for k, v in changes.model_dump().items() if v is not None}
        result = supabase.table(self.TABLE).update(update_data).eq('id_notificacion', id).select().single().execute()
        if result.error:
            raise result.error
        return NotificacionRecompra(**result.data)

    async def registrar_resultado(self, id: str, estado: str, intentos: int, error: str | None) -> NotificacionRecompra:
        result = supabase.table(self.TABLE).update({
            'estado_envio': estado,
            'intentos_envio': intentos,
            'ultimo_error': error,
        }).eq('id_notificacion', id).select().single().execute()
        if result.error:
            raise result.error
        return NotificacionRecompra(**result.data)

    async def delete(self, id: str) -> None:
        result = supabase.table(self.TABLE).delete().eq('id_notificacion', id).execute()
        if result.error:
            raise result.error


notificacion_repository = NotificacionRepository()
