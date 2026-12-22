from datetime import date
from unittest.mock import AsyncMock

import pytest
from fastapi import HTTPException

from src.controllers import abc_classification_controller, abc_rotation_controller
from src.dtos.abc_classification import ABCClassificationQueryDTO
from src.dtos.abc_rotation import ABCRotationQueryDTO
from src.routes import abc_rotation_routes


async def test_update_abc_rechaza_fechas_invertidas():
    query = ABCClassificationQueryDTO(fecha_inicio=date(2026, 2, 1), fecha_fin=date(2026, 1, 1))

    with pytest.raises(HTTPException) as error:
        await abc_classification_controller.update_abc(query)

    assert error.value.status_code == 400


async def test_update_abc_llama_al_servicio(monkeypatch):
    service = AsyncMock(return_value={"productos_actualizados": 2})
    monkeypatch.setattr(abc_classification_controller, "update_abc_classification", service)

    result = await abc_classification_controller.update_abc(
        ABCClassificationQueryDTO(fecha_inicio=date(2026, 1, 1), fecha_fin=date(2026, 1, 31))
    )

    assert result == {"productos_actualizados": 2}
    service.assert_awaited_once_with("2026-01-01", "2026-01-31")


async def test_get_abc_rotation_rechaza_fechas_invertidas():
    query = ABCRotationQueryDTO(fecha_inicio=date(2026, 2, 1), fecha_fin=date(2026, 1, 1))

    with pytest.raises(HTTPException) as error:
        await abc_rotation_controller.get_abc_rotation(query)

    assert error.value.status_code == 400


async def test_get_abc_rotation_llama_al_servicio(monkeypatch):
    service = AsyncMock(return_value={"total_unidades_vendidas": 10})
    monkeypatch.setattr(abc_rotation_controller, "calculate_abc_rotation", service)

    result = await abc_rotation_controller.get_abc_rotation(
        ABCRotationQueryDTO(fecha_inicio=date(2026, 1, 1), fecha_fin=date(2026, 1, 31))
    )

    assert result == {"total_unidades_vendidas": 10}
    service.assert_awaited_once_with("2026-01-01", "2026-01-31")


async def test_ruta_calcular_rotacion_delega(monkeypatch):
    controller = AsyncMock(return_value={"productos": []})
    monkeypatch.setattr(abc_rotation_routes, "get_abc_rotation", controller)

    result = await abc_rotation_routes.calculate_rotation(
        fecha_inicio=date(2026, 1, 1), fecha_fin=date(2026, 1, 31)
    )

    assert result == {"productos": []}
    query = controller.await_args.args[0]
    assert isinstance(query, ABCRotationQueryDTO)
    assert query.fecha_inicio == date(2026, 1, 1)
    assert query.fecha_fin == date(2026, 1, 31)


async def test_ruta_actualizar_clasificacion_delega(monkeypatch):
    controller = AsyncMock(return_value={"productos_actualizados": 1})
    monkeypatch.setattr(abc_rotation_routes, "update_abc", controller)

    result = await abc_rotation_routes.update_classification(
        fecha_inicio=date(2026, 1, 1), fecha_fin=date(2026, 1, 31)
    )

    assert result == {"productos_actualizados": 1}
    query = controller.await_args.args[0]
    assert isinstance(query, ABCClassificationQueryDTO)
    assert query.fecha_inicio == date(2026, 1, 1)
