from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from src.controllers import notificacion_controller
from src.dtos.notificacion import NotificacionRecompraUpdateDTO
from src.errors.http_error import HttpError

SERVICE = "src.controllers.notificacion_controller.notificacion_service"


def build_payload(roles, sub=None):
    return SimpleNamespace(sub=sub or str(uuid4()), user="ana", roles=roles)


def mock_service(monkeypatch, duenio):
    notificacion = SimpleNamespace(id_usuario=duenio)
    monkeypatch.setattr(f"{SERVICE}.get_notificacion", AsyncMock(return_value=notificacion))
    update = AsyncMock(return_value=notificacion)
    monkeypatch.setattr(f"{SERVICE}.update_notificacion", update)
    return update


async def test_admin_puede_cambiar_cualquier_campo(monkeypatch):
    update = mock_service(monkeypatch, str(uuid4()))

    await notificacion_controller.update_notificacion(
        str(uuid4()),
        NotificacionRecompraUpdateDTO(mensaje="Nuevo mensaje", estado_envio="ENVIADO"),
        build_payload(["ADMIN"]),
    )

    _, enviado = update.await_args.args
    assert enviado.mensaje == "Nuevo mensaje"
    assert enviado.estado_envio == "ENVIADO"


async def test_duenio_solo_cambia_el_estado(monkeypatch):
    duenio = str(uuid4())
    update = mock_service(monkeypatch, duenio)

    await notificacion_controller.update_notificacion(
        str(uuid4()),
        NotificacionRecompraUpdateDTO(mensaje="No permitido", estado_envio="LEIDA"),
        build_payload(["CLIENTE"], sub=duenio),
    )

    _, enviado = update.await_args.args
    assert enviado.estado_envio == "LEIDA"
    assert enviado.mensaje is None


async def test_duenio_requiere_indicar_el_estado(monkeypatch):
    duenio = str(uuid4())
    update = mock_service(monkeypatch, duenio)

    with pytest.raises(HttpError) as error:
        await notificacion_controller.update_notificacion(
            str(uuid4()),
            NotificacionRecompraUpdateDTO(mensaje="Solo mensaje"),
            build_payload(["CLIENTE"], sub=duenio),
        )

    assert error.value.status == 400
    update.assert_not_awaited()


async def test_no_puede_modificar_notificacion_ajena(monkeypatch):
    update = mock_service(monkeypatch, str(uuid4()))

    with pytest.raises(HttpError) as error:
        await notificacion_controller.update_notificacion(
            str(uuid4()),
            NotificacionRecompraUpdateDTO(estado_envio="LEIDA"),
            build_payload(["CLIENTE"]),
        )

    assert error.value.status == 403
    update.assert_not_awaited()
