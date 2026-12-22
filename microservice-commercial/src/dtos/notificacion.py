from pydantic import BaseModel, Field
from typing import Optional
from uuid import UUID


class NotificacionRecompraCreateDTO(BaseModel):
    id_usuario: UUID
    tipo_destinatario: str = Field(..., min_length=1, max_length=20)
    mensaje: str = Field(..., min_length=1)
    estado_envio: str = Field(..., min_length=1, max_length=20)


class NotificacionRecompraUpdateDTO(BaseModel):
    mensaje: Optional[str] = Field(None, min_length=1)
    estado_envio: Optional[str] = Field(None, max_length=20)
