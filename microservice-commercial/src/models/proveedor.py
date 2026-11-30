from pydantic import BaseModel
from typing import Optional
from uuid import UUID


class ProveedorBase(BaseModel):
    id_persona: UUID
    ruc_proveedor: str


class ProveedorCreate(ProveedorBase):
    pass


class ProveedorUpdate(BaseModel):
    id_persona: Optional[UUID] = None
    ruc_proveedor: Optional[str] = None


class Proveedor(ProveedorBase):
    id_proveedor: UUID

    class Config:
        from_attributes = True


class ProveedorWithPersona(Proveedor):
    persona: dict
