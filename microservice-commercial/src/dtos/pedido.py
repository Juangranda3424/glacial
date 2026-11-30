from pydantic import BaseModel, Field
from typing import Optional
from uuid import UUID


class DetallePedidoCreateDTO(BaseModel):
    id_producto: UUID
    cantidad: int = Field(..., gt=0)
    precio_unitario: float = Field(..., gt=0)


class PedidoCreateDTO(BaseModel):
    id_usuario_cliente: UUID
    id_usuario_vendedor: Optional[UUID] = None
    origen_pedido: Optional[str] = Field(None, max_length=30)
    estado_pedido: str = Field(..., min_length=1, max_length=30)
    total: float = Field(0.0, ge=0)
    detalles: list[DetallePedidoCreateDTO] = Field(..., min_length=1)


class PedidoUpdateDTO(BaseModel):
    id_usuario_vendedor: Optional[UUID] = None
    origen_pedido: Optional[str] = Field(None, max_length=30)
    estado_pedido: Optional[str] = Field(None, max_length=30)
    total: Optional[float] = Field(None, ge=0)
