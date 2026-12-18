from fastapi import APIRouter, Depends, Query
from src.controllers.abc_rotation_controller import get_abc_rotation
from src.controllers.abc_classification_controller import update_abc
from src.dtos.abc_rotation import ABCRotationQueryDTO
from src.dtos.abc_classification import ABCClassificationQueryDTO
from src.middlewares.auth import verify_token, has_role
from datetime import date

router = APIRouter(prefix="/api/abc-rotation", tags=["Rotación ABC"])
router.dependencies = [Depends(verify_token)]


@router.get(
    "/",
    summary="Calcular rotación ABC",
    description="Calcula la clasificación ABC de productos basado en ventas en un periodo de fechas. Requiere rol ADMIN o VENDEDOR.",
    dependencies=[Depends(has_role(['ADMIN', 'VENDEDOR']))]
)
async def calculate_rotation(
    fecha_inicio: date = Query(..., description="Fecha de inicio del periodo"),
    fecha_fin: date = Query(..., description="Fecha de fin del periodo"),
    payload = Depends(verify_token)
):
    query = ABCRotationQueryDTO(fecha_inicio=fecha_inicio, fecha_fin=fecha_fin)
    return await get_abc_rotation(query)


@router.post(
    "/update-classification",
    summary="Actualizar clasificación ABC",
    description="Actualiza la clasificación ABC de todos los productos según ventas en el periodo. Productos sin ventas se marcan como NULL (para revisión). Requiere rol ADMIN.",
    dependencies=[Depends(has_role(['ADMIN']))]
)
async def update_classification(
    fecha_inicio: date = Query(..., description="Fecha de inicio del periodo"),
    fecha_fin: date = Query(..., description="Fecha de fin del periodo"),
    payload = Depends(verify_token)
):
    query = ABCClassificationQueryDTO(fecha_inicio=fecha_inicio, fecha_fin=fecha_fin)
    return await update_abc(query)
