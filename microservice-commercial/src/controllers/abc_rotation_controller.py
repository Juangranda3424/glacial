from fastapi import HTTPException
from src.services.abc_rotation_service import calculate_abc_rotation
from src.dtos.abc_rotation import ABCRotationQueryDTO


async def get_abc_rotation(query: ABCRotationQueryDTO):
    """
    Obtiene la rotación ABC de productos para un periodo de fechas.
    Devuelve resultado vacío si no hay datos en el periodo.
    """
    if query.fecha_inicio > query.fecha_fin:
        raise HTTPException(status_code=400, detail="La fecha de inicio debe ser anterior a la fecha de fin")

    fecha_inicio_str = query.fecha_inicio.isoformat()
    fecha_fin_str = query.fecha_fin.isoformat()

    result = await calculate_abc_rotation(fecha_inicio_str, fecha_fin_str)

    return result
