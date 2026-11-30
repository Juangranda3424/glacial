from pydantic import BaseModel
from typing import Optional
from uuid import UUID


class DetallePedidoBase(BaseModel):
    id_pedido: UUID
    id_producto: UUID
    cantidad: int
    precio_unitario: float
    subtotal: float


class DetallePedidoCreate(DetallePedidoBase):
    pass


class DetallePedidoUpdate(BaseModel):
    cantidad: Optional[int] = None
    precio_unitario: Optional[float] = None
    subtotal: Optional[float] = None


class DetallePedido(DetallePedidoBase):
    id_detalle: UUID

    class Config:
        from_attributes = True


class DetallePedidoWithProducto(DetallePedido):
    producto: dict
