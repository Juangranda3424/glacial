from pydantic import BaseModel
from typing import Optional
from datetime import date
from uuid import UUID


class PerfilConsumoBase(BaseModel):
    id_usuario: UUID
    frecuencia_dias_fc: Optional[float] = None
    consumo_semanal_ce: Optional[int] = None
    fecha_ultima_compra: Optional[date] = None
    fecha_estimada_agotamiento: Optional[date] = None


class PerfilConsumoCreate(PerfilConsumoBase):
    pass


class PerfilConsumoUpdate(BaseModel):
    frecuencia_dias_fc: Optional[float] = None
    consumo_semanal_ce: Optional[int] = None
    fecha_ultima_compra: Optional[date] = None
    fecha_estimada_agotamiento: Optional[date] = None


class PerfilConsumo(PerfilConsumoBase):
    id_perfil: UUID

    class Config:
        from_attributes = True
