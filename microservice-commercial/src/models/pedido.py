from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from uuid import UUID


class PedidoBase(BaseModel):
    id_usuario_cliente: UUID
    id_usuario_vendedor: Optional[UUID] = None
    origen_pedido: Optional[str] = None
    estado_pedido: str
    total: float


class PedidoCreate(PedidoBase):
    pass


class PedidoUpdate(BaseModel):
    id_usuario_vendedor: Optional[UUID] = None
    origen_pedido: Optional[str] = None
    estado_pedido: Optional[str] = None
    total: Optional[float] = None


class Pedido(PedidoBase):
    id_pedido: UUID
    fecha_pedido: datetime

    class Config:
        from_attributes = True
