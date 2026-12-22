from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from src.controllers import pedido_controller
from src.dtos.pedido import DetallePedidoCreateDTO, PedidoCreateDTO, PedidoUpdateDTO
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
    mock_service(monkeypatch, pedido)
    confirmar = AsyncMock(return_value=pedido)
    monkeypatch.setattr(f"{SERVICE}.confirmar_pedido", confirmar)

    await pedido_controller.update_pedido(
        str(uuid4()),
        PedidoUpdateDTO(estado_pedido="confirmado", total=12.5),
        build_payload(["CLIENTE"], sub=cliente),
    )

    confirmar.assert_awaited_once()
    args = confirmar.await_args.args
    assert args[1] == 12.5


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


async def test_create_pedido_como_cliente_asigna_cliente(monkeypatch):
    create = AsyncMock(return_value={"id_pedido": "p1"})
    monkeypatch.setattr(f"{SERVICE}.create_pedido", create)
    payload = build_payload(["CLIENTE"], sub="cliente-1")
    input = PedidoCreateDTO(
        id_usuario_cliente=uuid4(),
        estado_pedido="borrador",
        detalles=[DetallePedidoCreateDTO(id_producto=uuid4(), cantidad=1, precio_unitario=2.0)],
    )

    result = await pedido_controller.create_pedido(input, payload)

    assert result == {"id_pedido": "p1"}
    assert str(input.id_usuario_cliente) == "cliente-1"
    create.assert_awaited_once()


async def test_create_pedido_como_vendedor_asigna_vendedor(monkeypatch):
    create = AsyncMock(return_value={"id_pedido": "p2"})
    monkeypatch.setattr(f"{SERVICE}.create_pedido", create)
    payload = build_payload(["VENDEDOR"], sub="vendedor-1")
    input = PedidoCreateDTO(
        id_usuario_cliente=uuid4(),
        estado_pedido="borrador",
        detalles=[DetallePedidoCreateDTO(id_producto=uuid4(), cantidad=1, precio_unitario=2.0)],
    )

    result = await pedido_controller.create_pedido(input, payload)

    assert result == {"id_pedido": "p2"}
    assert str(input.id_usuario_vendedor) == "vendedor-1"
    create.assert_awaited_once()


async def test_create_pedido_como_admin_no_sobrescribe_ids(monkeypatch):
    create = AsyncMock(return_value={"id_pedido": "p3"})
    monkeypatch.setattr(f"{SERVICE}.create_pedido", create)
    cliente_id = uuid4()
    payload = build_payload(["ADMIN"], sub="admin-1")
    input = PedidoCreateDTO(
        id_usuario_cliente=cliente_id,
        estado_pedido="borrador",
        detalles=[DetallePedidoCreateDTO(id_producto=uuid4(), cantidad=1, precio_unitario=2.0)],
    )

    result = await pedido_controller.create_pedido(input, payload)

    assert result == {"id_pedido": "p3"}
    assert input.id_usuario_cliente == cliente_id
    assert input.id_usuario_vendedor is None
    create.assert_awaited_once()
