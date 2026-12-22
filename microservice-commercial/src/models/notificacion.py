from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from uuid import UUID


class NotificacionRecompraBase(BaseModel):
    id_usuario: UUID
    tipo_destinatario: str
    mensaje: str
    estado_envio: str


class NotificacionRecompraCreate(NotificacionRecompraBase):
    pass


class NotificacionRecompraUpdate(BaseModel):
    mensaje: Optional[str] = None
    estado_envio: Optional[str] = None


class NotificacionRecompra(NotificacionRecompraBase):
    id_notificacion: UUID
    fecha_envio: datetime

    class Config:
        from_attributes = True
