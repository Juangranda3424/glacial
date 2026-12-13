from datetime import datetime, timezone
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from src.errors.http_error import HttpError
from src.models.common import Page
from src.models.solicitud import (
    SolicitudReabastecimiento,
    SolicitudReabastecimientoCreate,
    SolicitudReabastecimientoUpdate,
)
from src.services.solicitud_service import solicitud_service

REPO = "src.services.solicitud_service.solicitud_repository"


def build_solicitud(**overrides):
    data = {
        "id_solicitud": uuid4(),
        "id_alerta_stock": uuid4(),
        "id_usuario_bodeguero": uuid4(),
        "cantidad_solicitada": 10,
        "estado_solicitud": "PENDIENTE",
        "fecha_envio": datetime.now(timezone.utc),
    }
    data.update(overrides)
    return SolicitudReabastecimiento(**data)


async def test_get_solicitud_404(monkeypatch):
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=None))

    with pytest.raises(HttpError) as error:
        await solicitud_service.get_solicitud(str(uuid4()))

    assert error.value.status == 404


async def test_list_solicitudes_pasa_filtros(monkeypatch):
    page = Page(data=[], total=0, page=1, limit=20)
    list_mock = AsyncMock(return_value=page)
    monkeypatch.setattr(f"{REPO}.list", list_mock)
    proveedor = str(uuid4())

    await solicitud_service.list_solicitudes(
        page=1, limit=20, id_proveedor=proveedor, estado="PENDIENTE"
    )

    list_mock.assert_awaited_once_with(
        page=1, limit=20, id_proveedor=proveedor, estado="PENDIENTE"
    )


async def test_create_solicitud_ok(monkeypatch):
    solicitud = build_solicitud()
    create_mock = AsyncMock(return_value=solicitud)
    monkeypatch.setattr(f"{REPO}.create", create_mock)
    entrada = SolicitudReabastecimientoCreate(
        id_alerta_stock=solicitud.id_alerta_stock,
        id_usuario_bodeguero=solicitud.id_usuario_bodeguero,
        cantidad_solicitada=10,
        estado_solicitud="PENDIENTE",
    )

    result = await solicitud_service.create_solicitud(entrada)

    assert result == solicitud
    create_mock.assert_awaited_once_with(entrada)


async def test_update_solicitud_404(monkeypatch):
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=None))

    with pytest.raises(HttpError):
        await solicitud_service.update_solicitud(
            str(uuid4()), SolicitudReabastecimientoUpdate(estado_solicitud="ENVIADA")
        )


async def test_update_solicitud_ok(monkeypatch):
    solicitud = build_solicitud()
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=solicitud))
    update_mock = AsyncMock(return_value=solicitud)
    monkeypatch.setattr(f"{REPO}.update", update_mock)
    cambios = SolicitudReabastecimientoUpdate(estado_solicitud="ENVIADA")

    await solicitud_service.update_solicitud(str(solicitud.id_solicitud), cambios)

    update_mock.assert_awaited_once_with(str(solicitud.id_solicitud), cambios)


async def test_delete_solicitud_404(monkeypatch):
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=None))
    delete_mock = AsyncMock()
    monkeypatch.setattr(f"{REPO}.delete", delete_mock)

    with pytest.raises(HttpError):
        await solicitud_service.delete_solicitud(str(uuid4()))

    delete_mock.assert_not_awaited()


async def test_delete_solicitud_ok(monkeypatch):
    solicitud = build_solicitud()
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=solicitud))
    delete_mock = AsyncMock()
    monkeypatch.setattr(f"{REPO}.delete", delete_mock)

    await solicitud_service.delete_solicitud(str(solicitud.id_solicitud))

    delete_mock.assert_awaited_once_with(str(solicitud.id_solicitud))
