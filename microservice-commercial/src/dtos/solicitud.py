from pydantic import BaseModel, Field
from typing import Optional
from uuid import UUID


class SolicitudReabastecimientoCreateDTO(BaseModel):
    id_proveedor: Optional[UUID] = None
    id_alerta_stock: UUID
    id_usuario_bodeguero: UUID
    nombre_proveedor: Optional[str] = Field(None, max_length=100)
    correo_proveedor: Optional[str] = Field(None, max_length=100)
    cantidad_solicitada: int = Field(..., gt=0)
    estado_solicitud: str = Field(..., min_length=1, max_length=30)


class SolicitudReabastecimientoUpdateDTO(BaseModel):
    id_proveedor: Optional[UUID] = None
    nombre_proveedor: Optional[str] = Field(None, max_length=100)
    correo_proveedor: Optional[str] = Field(None, max_length=100)
    cantidad_solicitada: Optional[int] = Field(None, gt=0)
    estado_solicitud: Optional[str] = Field(None, max_length=30)
