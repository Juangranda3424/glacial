from src.config.supabase import supabase
from src.models.proveedor import Proveedor, ProveedorCreate, ProveedorUpdate
from src.models.common import Page
from typing import Optional


class ProveedorRepository:
    TABLE = 'proveedor'

    async def create(self, input: ProveedorCreate) -> Proveedor:
        result = supabase.table(self.TABLE).insert(input.model_dump()).select().single().execute()
        if result.error:
            raise result.error
        return Proveedor(**result.data)

    async def get_by_id(self, id: str) -> Optional[Proveedor]:
        result = supabase.table(self.TABLE).select('*, persona(*)').eq('id_proveedor', id).execute()
        if not result.data:
            return None
        return Proveedor(**result.data[0])

    async def get_by_ruc(self, ruc: str) -> Optional[Proveedor]:
        result = supabase.table(self.TABLE).select('*').eq('ruc_proveedor', ruc).execute()
        if not result.data:
            return None
        return Proveedor(**result.data[0])

    async def list(self, page: int = 1, limit: int = 20, only_active: bool = False) -> Page:
        from_val = (page - 1) * limit
        to_val = from_val + limit - 1

        query = supabase.table(self.TABLE).select('*, persona(*)', count='exact')
        if only_active:
            query = query.eq('persona->>estado', True)

        result = query.range(from_val, to_val).order('ruc_proveedor').execute()

        return Page(
            data=result.data,
            total=result.count or 0,
            page=page,
            limit=limit
        )

    async def update(self, id: str, changes: ProveedorUpdate) -> Proveedor:
        update_data = {k: v for k, v in changes.model_dump().items() if v is not None}
        result = supabase.table(self.TABLE).update(update_data).eq('id_proveedor', id).select().single().execute()
        if result.error:
            raise result.error
        return Proveedor(**result.data)

    async def delete(self, id: str) -> None:
        result = supabase.table(self.TABLE).delete().eq('id_proveedor', id).execute()
        if result.error:
            raise result.error


proveedor_repository = ProveedorRepository()
