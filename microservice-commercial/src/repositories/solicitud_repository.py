from src.config.supabase import supabase
from src.models.solicitud import SolicitudReabastecimiento, SolicitudReabastecimientoCreate, SolicitudReabastecimientoUpdate
from src.models.common import Page
from typing import Optional


class SolicitudRepository:
    TABLE = 'solicitudreabastecimiento'

    async def create(self, input: SolicitudReabastecimientoCreate) -> SolicitudReabastecimiento:
        result = supabase.table(self.TABLE).insert(input.model_dump()).select().single().execute()
        if result.error:
            raise result.error
        return SolicitudReabastecimiento(**result.data)

    async def get_by_id(self, id: str) -> Optional[SolicitudReabastecimiento]:
        result = supabase.table(self.TABLE).select('*, proveedor(*)').eq('id_solicitud', id).execute()
        if not result.data:
            return None
        return SolicitudReabastecimiento(**result.data[0])

    async def list(self, page: int = 1, limit: int = 20, id_proveedor: Optional[str] = None, estado: Optional[str] = None) -> Page:
        from_val = (page - 1) * limit
        to_val = from_val + limit - 1

        query = supabase.table(self.TABLE).select('*, proveedor(*)', count='exact')
        if id_proveedor:
            query = query.eq('id_proveedor', id_proveedor)
        if estado:
            query = query.eq('estado_solicitud', estado)

        result = query.range(from_val, to_val).order('fecha_envio', ascending=False).execute()

        return Page(
            data=result.data,
            total=result.count or 0,
            page=page,
            limit=limit
        )

    async def update(self, id: str, changes: SolicitudReabastecimientoUpdate) -> SolicitudReabastecimiento:
        update_data = {k: v for k, v in changes.model_dump().items() if v is not None}
        result = supabase.table(self.TABLE).update(update_data).eq('id_solicitud', id).select().single().execute()
        if result.error:
            raise result.error
        return SolicitudReabastecimiento(**result.data)

    async def delete(self, id: str) -> None:
        result = supabase.table(self.TABLE).delete().eq('id_solicitud', id).execute()
        if result.error:
            raise result.error


solicitud_repository = SolicitudRepository()
