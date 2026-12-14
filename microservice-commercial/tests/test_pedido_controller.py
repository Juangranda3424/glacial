from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from src.controllers import pedido_controller
from src.dtos.pedido import PedidoUpdateDTO
from src.errors.http_error import HttpError

SERVICE = "src.controllers.pedido_controller.pedido_service"


def build_payload(roles, sub=None):
    return SimpleNamespace(sub=sub or str(uuid4()), user="ana", roles=roles)


def build_pedido(cliente):
    return {"id_pedido": str(uuid4()), "id_usuario_cliente": cliente, "total": 10.0}


def mock_service(monkeypatch, pedido):
    monkeypatch.setattr(f"{SERVICE}.get_pedido", AsyncMock(return_value=pedido))
    update = AsyncMock(return_value=pedido)
    monkeypatch.setattr(f"{SERVICE}.update_pedido", update)
    return update


async def test_admin_actualiza_cualquier_campo(monkeypatch):
    pedido = build_pedido(str(uuid4()))
    update = mock_service(monkeypatch, pedido)

    result = await pedido_controller.update_pedido(
        str(uuid4()),
        PedidoUpdateDTO(origen_pedido="web", total=25.0),
        build_payload(["ADMIN"]),
    )

    assert result == pedido
    _, enviado = update.await_args.args
    assert enviado.origen_pedido == "web"
    assert enviado.total == 25.0


async def test_vendedor_actualiza_cualquier_campo(monkeypatch):
    pedido = build_pedido(str(uuid4()))
    update = mock_service(monkeypatch, pedido)

    await pedido_controller.update_pedido(
        str(uuid4()),
        PedidoUpdateDTO(estado_pedido="aprobado"),
        build_payload(["VENDEDOR"]),
    )

    _, enviado = update.await_args.args
    assert enviado.estado_pedido == "aprobado"


async def test_bodeguero_solo_cambia_el_estado(monkeypatch):
    pedido = build_pedido(str(uuid4()))
    update = mock_service(monkeypatch, pedido)

    await pedido_controller.update_pedido(
        str(uuid4()),
        PedidoUpdateDTO(estado_pedido="despachado", total=999.0),
        build_payload(["BODEGUERO"]),
    )

    _, enviado = update.await_args.args
    assert enviado.estado_pedido == "despachado"
    assert enviado.total is None


async def test_bodeguero_requiere_indicar_el_estado(monkeypatch):
    pedido = build_pedido(str(uuid4()))
    update = mock_service(monkeypatch, pedido)

    with pytest.raises(HttpError) as error:
        await pedido_controller.update_pedido(
            str(uuid4()), PedidoUpdateDTO(total=5.0), build_payload(["BODEGUERO"])
        )

    assert error.value.status == 400
    update.assert_not_awaited()


async def test_cliente_confirma_su_propio_pedido(monkeypatch):
    cliente = str(uuid4())
    pedido = build_pedido(cliente)
    update = mock_service(monkeypatch, pedido)

    await pedido_controller.update_pedido(
        str(uuid4()),
        PedidoUpdateDTO(estado_pedido="confirmado", total=12.5),
        build_payload(["CLIENTE"], sub=cliente),
    )

    _, enviado = update.await_args.args
    assert enviado.estado_pedido == "confirmado"
    assert enviado.total == 12.5


async def test_cliente_no_modifica_pedido_ajeno(monkeypatch):
    pedido = build_pedido(str(uuid4()))
    update = mock_service(monkeypatch, pedido)

    with pytest.raises(HttpError) as error:
        await pedido_controller.update_pedido(
            str(uuid4()),
            PedidoUpdateDTO(estado_pedido="confirmado"),
            build_payload(["CLIENTE"]),
        )

    assert error.value.status == 403
    update.assert_not_awaited()


async def test_cliente_no_puede_despachar(monkeypatch):
    cliente = str(uuid4())
    pedido = build_pedido(cliente)
    update = mock_service(monkeypatch, pedido)

    with pytest.raises(HttpError) as error:
        await pedido_controller.update_pedido(
            str(uuid4()),
            PedidoUpdateDTO(estado_pedido="despachado"),
            build_payload(["CLIENTE"], sub=cliente),
        )

    assert error.value.status == 403
    update.assert_not_awaited()


async def test_rol_desconocido_no_puede_actualizar(monkeypatch):
    pedido = build_pedido(str(uuid4()))
    update = mock_service(monkeypatch, pedido)

    with pytest.raises(HttpError) as error:
        await pedido_controller.update_pedido(
            str(uuid4()), PedidoUpdateDTO(total=8.0), build_payload(["VISITANTE"])
        )

    assert error.value.status == 403
    update.assert_not_awaited()
