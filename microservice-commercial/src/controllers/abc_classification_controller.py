from fastapi import HTTPException
from src.services.abc_classification_service import update_abc_classification
from src.dtos.abc_classification import ABCClassificationQueryDTO


async def update_abc(query: ABCClassificationQueryDTO):
    """
    Actualiza la clasificación ABC de todos los productos según ventas en el periodo.
    Productos sin ventas se marcan como NULL (para revisión).
    """
    if query.fecha_inicio > query.fecha_fin:
        raise HTTPException(status_code=400, detail="La fecha de inicio debe ser anterior a la fecha de fin")

    fecha_inicio_str = query.fecha_inicio.isoformat()
    fecha_fin_str = query.fecha_fin.isoformat()

    result = await update_abc_classification(fecha_inicio_str, fecha_fin_str)

    return result
