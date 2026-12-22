from datetime import datetime, timezone
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from src.errors.http_error import HttpError
from src.models.detalle_pedido import DetallePedido, DetallePedidoCreate
from src.models.pedido import Pedido, PedidoCreate, PedidoUpdate
from src.services.pedido_service import pedido_service

PEDIDO_REPO = "src.services.pedido_service.pedido_repository"
DETALLE_REPO = "src.services.pedido_service.detalle_pedido_repository"


def build_pedido(**overrides):
    data = {
        "id_pedido": uuid4(),
        "id_usuario_cliente": uuid4(),
        "estado_pedido": "PENDIENTE",
        "total": 0.0,
        "fecha_pedido": datetime.now(timezone.utc),
    }
    data.update(overrides)
    return Pedido(**data)


def build_detalle_create(cantidad, precio):
    return DetallePedidoCreate(
        id_pedido=uuid4(),
        id_producto=uuid4(),
        cantidad=cantidad,
        precio_unitario=precio,
        subtotal=0,
    )


async def test_get_pedido_404(monkeypatch):
    monkeypatch.setattr(f"{PEDIDO_REPO}.get_by_id", AsyncMock(return_value=None))

    with pytest.raises(HttpError) as error:
        await pedido_service.get_pedido(str(uuid4()))

    assert error.value.status == 404


async def test_get_pedido_incluye_detalles(monkeypatch):
    pedido = build_pedido()
    detalle = DetallePedido(
        id_detalle=uuid4(),
        id_pedido=pedido.id_pedido,
        id_producto=uuid4(),
        cantidad=1,
        precio_unitario=5.0,
        subtotal=5.0,
    )
    monkeypatch.setattr(f"{PEDIDO_REPO}.get_by_id", AsyncMock(return_value=pedido))
    monkeypatch.setattr(f"{DETALLE_REPO}.list_by_pedido", AsyncMock(return_value=[detalle]))

    result = await pedido_service.get_pedido(str(pedido.id_pedido))

    assert result["id_pedido"] == pedido.id_pedido
    assert result["detalles"] == [detalle]


async def test_create_pedido_calcula_subtotales_y_total(monkeypatch):
    pedido = build_pedido()
    monkeypatch.setattr(f"{PEDIDO_REPO}.create", AsyncMock(return_value=pedido))

    class _Q:
        def select(self, *a, **k): return self
        def eq(self, *a, **k): return self
        def limit(self, *a, **k): return self
        def execute(self):
            return type("R", (), {"data": [{"id_producto": "p", "nombre": "Prod", "stock_actual": 999, "estado": True}]})()

    class _SB:
        def table(self, name): return _Q()

    monkeypatch.setattr("src.services.pedido_service.supabase", _SB())

    async def crear_detalle(detalle):
        return DetallePedido(id_detalle=uuid4(), **detalle.model_dump())

    detalle_create = AsyncMock(side_effect=crear_detalle)
    monkeypatch.setattr(f"{DETALLE_REPO}.create", detalle_create)

    pedido_actualizado = build_pedido(id_pedido=pedido.id_pedido, total=30.0)
    update_mock = AsyncMock(return_value=pedido_actualizado)
    monkeypatch.setattr(f"{PEDIDO_REPO}.update", update_mock)

    detalles = [build_detalle_create(2, 10.0), build_detalle_create(1, 10.0)]

    result = await pedido_service.create_pedido(
        PedidoCreate(
            id_usuario_cliente=pedido.id_usuario_cliente,
            estado_pedido="PENDIENTE",
            total=0,
        ),
        detalles,
    )

    assert [d.subtotal for d in detalles] == [20.0, 10.0]
    assert all(d.id_pedido == pedido.id_pedido for d in detalles)
    assert result["total"] == 30.0
    assert len(result["detalles"]) == 2
    assert update_mock.await_args.args[0] == str(pedido.id_pedido)
    assert update_mock.await_args.args[1].total == 30.0


async def test_create_pedido_sin_detalles_deja_total_cero(monkeypatch):
    pedido = build_pedido()
    monkeypatch.setattr(f"{PEDIDO_REPO}.create", AsyncMock(return_value=pedido))
    update_mock = AsyncMock(return_value=build_pedido(total=0))
    monkeypatch.setattr(f"{PEDIDO_REPO}.update", update_mock)

    result = await pedido_service.create_pedido(
        PedidoCreate(
            id_usuario_cliente=pedido.id_usuario_cliente,
            estado_pedido="PENDIENTE",
            total=0,
        ),
        [],
    )

    assert result["detalles"] == []
    assert update_mock.await_args.args[1].total == 0.0


async def test_update_pedido_404(monkeypatch):
    monkeypatch.setattr(f"{PEDIDO_REPO}.get_by_id", AsyncMock(return_value=None))

    with pytest.raises(HttpError):
        await pedido_service.update_pedido(str(uuid4()), PedidoUpdate(estado_pedido="PAGADO"))


async def test_update_pedido_delega_cambios(monkeypatch):
    pedido = build_pedido()
    monkeypatch.setattr(f"{PEDIDO_REPO}.get_by_id", AsyncMock(return_value=pedido))
    monkeypatch.setattr(f"{DETALLE_REPO}.list_by_pedido", AsyncMock(return_value=[]))
    update_mock = AsyncMock(return_value=pedido)
    monkeypatch.setattr(f"{PEDIDO_REPO}.update", update_mock)
    cambios = PedidoUpdate(estado_pedido="PAGADO")

    await pedido_service.update_pedido(str(pedido.id_pedido), cambios)

    update_mock.assert_awaited_once_with(str(pedido.id_pedido), cambios)


async def test_delete_pedido_borra_detalles_antes_del_pedido(monkeypatch):
    pedido = build_pedido()
    monkeypatch.setattr(f"{PEDIDO_REPO}.get_by_id", AsyncMock(return_value=pedido))
    monkeypatch.setattr(f"{DETALLE_REPO}.list_by_pedido", AsyncMock(return_value=[]))
    llamadas = []

    async def borrar_detalles(pedido_id):
        llamadas.append(("detalles", pedido_id))

    async def borrar_pedido(pedido_id):
        llamadas.append(("pedido", pedido_id))

    monkeypatch.setattr(f"{DETALLE_REPO}.delete_by_pedido", borrar_detalles)
    monkeypatch.setattr(f"{PEDIDO_REPO}.delete", borrar_pedido)

    await pedido_service.delete_pedido(str(pedido.id_pedido))

    assert llamadas == [
        ("detalles", str(pedido.id_pedido)),
        ("pedido", str(pedido.id_pedido)),
    ]


async def test_delete_pedido_404_no_borra_nada(monkeypatch):
    monkeypatch.setattr(f"{PEDIDO_REPO}.get_by_id", AsyncMock(return_value=None))
    delete_pedido = AsyncMock()
    delete_detalles = AsyncMock()
    monkeypatch.setattr(f"{PEDIDO_REPO}.delete", delete_pedido)
    monkeypatch.setattr(f"{DETALLE_REPO}.delete_by_pedido", delete_detalles)

    with pytest.raises(HttpError):
        await pedido_service.delete_pedido(str(uuid4()))

    delete_pedido.assert_not_awaited()
    delete_detalles.assert_not_awaited()
