from pydantic import BaseModel, Field
from typing import Optional
from datetime import date


class ABCRotationQueryDTO(BaseModel):
    fecha_inicio: date = Field(..., description="Fecha de inicio del periodo")
    fecha_fin: date = Field(..., description="Fecha de fin del periodo")


class ABCProductDTO(BaseModel):
    id_producto: str
    codigo_sku: str
    nombre: str
    unidades_vendidas: int
    participacion_porcentaje: float
    clasificacion: str


class ABCRotationResultDTO(BaseModel):
    periodo_inicio: date
    periodo_fin: date
    total_unidades_vendidas: int
    productos: list[ABCProductDTO]
    resumen: dict[str, int]
