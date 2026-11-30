from pydantic import BaseModel, Field, field_validator
from typing import Optional
from uuid import UUID


class ProveedorCreateDTO(BaseModel):
    id_persona: UUID
    ruc_proveedor: str = Field(..., min_length=1, max_length=20)

    @field_validator('ruc_proveedor')
    @classmethod
    def ruc_must_not_be_empty(cls, v):
        if not v or not v.strip():
            raise ValueError('RUC no puede estar vacío')
        return v.strip()


class ProveedorUpdateDTO(BaseModel):
    id_persona: Optional[UUID] = None
    ruc_proveedor: Optional[str] = Field(None, max_length=20)

    @field_validator('ruc_proveedor')
    @classmethod
    def ruc_must_not_be_empty(cls, v):
        if v is not None and (not v or not v.strip()):
            raise ValueError('RUC no puede estar vacío')
        return v.strip() if v else v
