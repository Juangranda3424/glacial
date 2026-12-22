from pydantic import BaseModel, Field
from typing import Optional
from datetime import date


class ABCClassificationQueryDTO(BaseModel):
    fecha_inicio: date = Field(..., description="Fecha de inicio del periodo para calcular ABC")
    fecha_fin: date = Field(..., description="Fecha de fin del periodo")


class ABCClassificationResultDTO(BaseModel):
    periodo_inicio: date
    periodo_fin: date
    productos_actualizados: int
    productos_para_revision: int
    resumen: dict[str, int]
