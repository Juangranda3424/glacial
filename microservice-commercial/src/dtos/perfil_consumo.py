from pydantic import BaseModel, Field
from typing import Optional
from uuid import UUID


class PerfilConsumoCreateDTO(BaseModel):
    id_usuario: UUID
    frecuencia_dias_fc: Optional[float] = Field(None, ge=0)
    consumo_semanal_ce: Optional[int] = Field(None, ge=0)
    fecha_ultima_compra: Optional[str] = None
    fecha_estimada_agotamiento: Optional[str] = None


class PerfilConsumoUpdateDTO(BaseModel):
    frecuencia_dias_fc: Optional[float] = Field(None, ge=0)
    consumo_semanal_ce: Optional[int] = Field(None, ge=0)
    fecha_ultima_compra: Optional[str] = None
    fecha_estimada_agotamiento: Optional[str] = None
