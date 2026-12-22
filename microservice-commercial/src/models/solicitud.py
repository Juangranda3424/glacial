from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from uuid import UUID


class SolicitudReabastecimientoBase(BaseModel):
    id_proveedor: Optional[UUID] = None
    id_alerta_stock: UUID
    id_usuario_bodeguero: UUID
    nombre_proveedor: Optional[str] = None
    correo_proveedor: Optional[str] = None
    cantidad_solicitada: int
    estado_solicitud: str


class SolicitudReabastecimientoCreate(SolicitudReabastecimientoBase):
    pass


class SolicitudReabastecimientoUpdate(BaseModel):
    id_proveedor: Optional[UUID] = None
    nombre_proveedor: Optional[str] = None
    correo_proveedor: Optional[str] = None
    cantidad_solicitada: Optional[int] = None
    estado_solicitud: Optional[str] = None


class SolicitudReabastecimiento(SolicitudReabastecimientoBase):
    id_solicitud: UUID
    fecha_envio: datetime

    class Config:
        from_attributes = True
