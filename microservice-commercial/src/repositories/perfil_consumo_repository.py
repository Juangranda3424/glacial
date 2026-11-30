from src.config.supabase import supabase
from src.models.perfil_consumo import PerfilConsumo, PerfilConsumoCreate, PerfilConsumoUpdate
from src.models.common import Page
from typing import Optional


class PerfilConsumoRepository:
    TABLE = 'perfilconsumocliente'

    async def create(self, input: PerfilConsumoCreate) -> PerfilConsumo:
        result = supabase.table(self.TABLE).insert(input.model_dump()).select().single().execute()
        if result.error:
            raise result.error
        return PerfilConsumo(**result.data)

    async def get_by_id(self, id: str) -> Optional[PerfilConsumo]:
        result = supabase.table(self.TABLE).select('*').eq('id_perfil', id).execute()
        if not result.data:
            return None
        return PerfilConsumo(**result.data[0])

    async def get_by_usuario(self, id_usuario: str) -> Optional[PerfilConsumo]:
        result = supabase.table(self.TABLE).select('*').eq('id_usuario', id_usuario).execute()
        if not result.data:
            return None
        return PerfilConsumo(**result.data[0])

    async def list(self, page: int = 1, limit: int = 20) -> Page:
        from_val = (page - 1) * limit
        to_val = from_val + limit - 1

        result = supabase.table(self.TABLE).select('*', count='exact').range(from_val, to_val).order('fecha_ultima_compra', nulls_last=True).execute()

        return Page(
            data=result.data,
            total=result.count or 0,
            page=page,
            limit=limit
        )

    async def update(self, id: str, changes: PerfilConsumoUpdate) -> PerfilConsumo:
        update_data = {k: v for k, v in changes.model_dump().items() if v is not None}
        result = supabase.table(self.TABLE).update(update_data).eq('id_perfil', id).select().single().execute()
        if result.error:
            raise result.error
        return PerfilConsumo(**result.data)

    async def update_by_usuario(self, id_usuario: str, changes: PerfilConsumoUpdate) -> PerfilConsumo:
        update_data = {k: v for k, v in changes.model_dump().items() if v is not None}
        result = supabase.table(self.TABLE).update(update_data).eq('id_usuario', id_usuario).select().single().execute()
        if result.error:
            raise result.error
        return PerfilConsumo(**result.data)

    async def delete(self, id: str) -> None:
        result = supabase.table(self.TABLE).delete().eq('id_perfil', id).execute()
        if result.error:
            raise result.error


perfil_consumo_repository = PerfilConsumoRepository()
