from datetime import datetime, timezone
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from src.errors.http_error import HttpError
from src.models.common import Page
from src.models.notificacion import (
    NotificacionRecompra,
    NotificacionRecompraCreate,
    NotificacionRecompraUpdate,
)
from src.services.notificacion_service import notificacion_service

REPO = "src.services.notificacion_service.notificacion_repository"


def build_notificacion(**overrides):
    data = {
        "id_notificacion": uuid4(),
        "id_usuario": uuid4(),
        "tipo_destinatario": "CLIENTE",
        "mensaje": "Tu producto está por agotarse",
        "estado_envio": "PENDIENTE",
        "fecha_envio": datetime.now(timezone.utc),
    }
    data.update(overrides)
    return NotificacionRecompra(**data)


async def test_get_notificacion_404(monkeypatch):
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=None))

    with pytest.raises(HttpError) as error:
        await notificacion_service.get_notificacion(str(uuid4()))

    assert error.value.status == 404


async def test_list_notificaciones_filtra_por_usuario(monkeypatch):
    page = Page(data=[], total=0, page=1, limit=20)
    list_mock = AsyncMock(return_value=page)
    monkeypatch.setattr(f"{REPO}.list", list_mock)
    usuario = str(uuid4())

    await notificacion_service.list_notificaciones(page=1, limit=20, id_usuario=usuario)

    list_mock.assert_awaited_once_with(page=1, limit=20, id_usuario=usuario)


async def test_create_notificacion_ok(monkeypatch):
    notificacion = build_notificacion()
    create_mock = AsyncMock(return_value=notificacion)
    monkeypatch.setattr(f"{REPO}.create", create_mock)
    entrada = NotificacionRecompraCreate(
        id_usuario=notificacion.id_usuario,
        tipo_destinatario="CLIENTE",
        mensaje="Mensaje",
        estado_envio="PENDIENTE",
    )

    result = await notificacion_service.create_notificacion(entrada)

    assert result == notificacion
    create_mock.assert_awaited_once_with(entrada)


async def test_update_notificacion_404(monkeypatch):
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=None))

    with pytest.raises(HttpError):
        await notificacion_service.update_notificacion(
            str(uuid4()), NotificacionRecompraUpdate(estado_envio="ENVIADA")
        )


async def test_update_notificacion_ok(monkeypatch):
    notificacion = build_notificacion()
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=notificacion))
    update_mock = AsyncMock(return_value=notificacion)
    monkeypatch.setattr(f"{REPO}.update", update_mock)
    cambios = NotificacionRecompraUpdate(estado_envio="ENVIADA")

    await notificacion_service.update_notificacion(
        str(notificacion.id_notificacion), cambios
    )

    update_mock.assert_awaited_once_with(str(notificacion.id_notificacion), cambios)


async def test_delete_notificacion_404(monkeypatch):
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=None))
    delete_mock = AsyncMock()
    monkeypatch.setattr(f"{REPO}.delete", delete_mock)

    with pytest.raises(HttpError):
        await notificacion_service.delete_notificacion(str(uuid4()))

    delete_mock.assert_not_awaited()


async def test_delete_notificacion_ok(monkeypatch):
    notificacion = build_notificacion()
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=notificacion))
    delete_mock = AsyncMock()
    monkeypatch.setattr(f"{REPO}.delete", delete_mock)

    await notificacion_service.delete_notificacion(str(notificacion.id_notificacion))

    delete_mock.assert_awaited_once_with(str(notificacion.id_notificacion))
