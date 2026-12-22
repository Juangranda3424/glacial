from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

import src.controllers.pedido_controller as controller
import src.repositories.notificacion_repository as notif_repo_mod
import src.repositories.pedido_repository as pedido_repo_mod
import src.services.pedido_service as pedido_service_mod
from src.dtos.pedido import PedidoCreateDTO, PedidoUpdateDTO
from src.errors.http_error import HttpError
from src.models.notificacion import NotificacionRecompra
from src.models.pedido import Pedido, PedidoCreate
from src.services.pedido_service import PedidoService


def build_payload(roles, sub=None):
    return SimpleNamespace(sub=sub or str(uuid4()), roles=roles)


def build_pedido_model():
    return Pedido(
        id_pedido=uuid4(),
        id_usuario_cliente=uuid4(),
        estado_pedido="PENDIENTE",
        total=10.0,
        fecha_pedido=datetime.now(timezone.utc),
    )


def build_notificacion():
    return NotificacionRecompra(
        id_notificacion=uuid4(),
        id_usuario=uuid4(),
        tipo_destinatario="CLIENTE",
        mensaje="Aviso",
        estado_envio="PENDIENTE",
        fecha_envio=datetime.now(timezone.utc),
    )


class Query:
    def __init__(self, data=None, error=None):
        self.data = data
        self.error = error

    def update(self, *a, **k): return self
    def eq(self, *a, **k): return self
    def select(self, *a, **k): return self
    def single(self, *a, **k): return self
    def execute(self): return SimpleNamespace(data=self.data, error=self.error)


class RPC:
    def __init__(self, data=None, error=None):
        self.data = data
        self.error = error

    def execute(self):
        return SimpleNamespace(data=self.data, error=self.error)


class FakeSupabase:
    def __init__(self, response):
        self.response = response

    def table(self, name):
        return self.response

    def rpc(self, name, params):
        return self.response


async def test_admin_confirmando_delega_en_confirmar(monkeypatch):
    confirmar = AsyncMock(return_value={"confirmado": True})
    monkeypatch.setattr(controller.pedido_service, "get_pedido", AsyncMock(return_value={"id_usuario_cliente": uuid4()}))
    monkeypatch.setattr(controller.pedido_service, "confirmar_pedido", confirmar)

    result = await controller.update_pedido(
        "p1", PedidoUpdateDTO(estado_pedido="confirmado", total=20.0), build_payload(["ADMIN"])
    )

    assert result == {"confirmado": True}
    confirmar.assert_awaited_once_with("p1", 20.0)


async def test_vendedor_recibe_datos_de_cliente_y_vendedor(monkeypatch):
    created = {"id_pedido": str(uuid4())}
    create = AsyncMock(return_value=created)
    monkeypatch.setattr(controller.pedido_service, "create_pedido", create)

    dto = PedidoCreateDTO(
        id_usuario_cliente=uuid4(),
        estado_pedido="PENDIENTE",
        total=1.0,
        detalles=[{"id_producto": uuid4(), "cantidad": 1, "precio_unitario": 1.0}],
    )
    payload = build_payload(["VENDEDOR"], "vendedor-1")
    await controller.create_pedido(dto, payload)

    assert dto.id_usuario_vendedor == payload.sub
    create.assert_awaited_once_with(dto, dto.detalles)


async def test_bodeguero_no_puede_confirmar(monkeypatch):
    monkeypatch.setattr(controller.pedido_service, "get_pedido", AsyncMock(return_value={"id_usuario_cliente": uuid4()}))

    with pytest.raises(HttpError) as error:
        await controller.update_pedido(
            "p1", PedidoUpdateDTO(estado_pedido="CONFIRMADO"), build_payload(["BODEGUERO"])
        )

    assert error.value.status == 403
    assert "No puedes modificar" not in error.value.message


async def test_cliente_actualiza_su_pedido(monkeypatch):
    cliente = str(uuid4())
    update = AsyncMock(return_value={"ok": True})
    monkeypatch.setattr(controller.pedido_service, "get_pedido", AsyncMock(return_value={"id_usuario_cliente": cliente}))
    monkeypatch.setattr(controller.pedido_service, "update_pedido", update)

    result = await controller.update_pedido(
        "p1", PedidoUpdateDTO(estado_pedido="borrador", total=5.0), build_payload(["CLIENTE"], cliente)
    )

    assert result == {"ok": True}
    changes = update.await_args.args[1]
    assert changes.estado_pedido == "borrador"
    assert changes.total == 5.0


async def test_cliente_no_puede_asignar_otros_estados(monkeypatch):
    cliente = str(uuid4())
    monkeypatch.setattr(controller.pedido_service, "get_pedido", AsyncMock(return_value={"id_usuario_cliente": cliente}))

    with pytest.raises(HttpError) as error:
        await controller.update_pedido(
            "p1", PedidoUpdateDTO(estado_pedido="DESPACHADO"), build_payload(["CLIENTE"], cliente)
        )

    assert error.value.status == 403


async def test_cliente_confirmando_delega_en_confirmar(monkeypatch):
    cliente = str(uuid4())
    confirmar = AsyncMock(return_value={"confirmado": True})
    monkeypatch.setattr(controller.pedido_service, "get_pedido", AsyncMock(return_value={"id_usuario_cliente": cliente}))
    monkeypatch.setattr(controller.pedido_service, "confirmar_pedido", confirmar)

    await controller.update_pedido(
        "p1", PedidoUpdateDTO(estado_pedido="CONFIRMADO", total=7.0), build_payload(["CLIENTE"], cliente)
    )

    confirmar.assert_awaited_once_with("p1", 7.0)


class QueryStock:
    def __init__(self, data):
        self.data = data

    def select(self, *a, **k): return self
    def eq(self, *a, **k): return self
    def limit(self, *a, **k): return self
    def execute(self): return SimpleNamespace(data=self.data)


class SupabaseStock:
    def __init__(self, producto):
        self.producto = producto

    def table(self, name):
        assert name == "producto"
        return QueryStock([self.producto] if self.producto else [])


def detalle():
    return SimpleNamespace(id_producto=uuid4(), cantidad=2)


async def test_validar_stock_producto_no_existe(monkeypatch):
    svc = PedidoService()
    monkeypatch.setattr(pedido_service_mod, "supabase", SupabaseStock(None))

    with pytest.raises(HttpError) as error:
        await svc._validar_stock_detalles([detalle()])

    assert error.value.status == 409
    assert "no encontrado" in error.value.message


async def test_validar_stock_producto_no_disponible(monkeypatch):
    svc = PedidoService()
    monkeypatch.setattr(pedido_service_mod, "supabase", SupabaseStock({"nombre": "Lápiz", "estado": False}))

    with pytest.raises(HttpError) as error:
        await svc._validar_stock_detalles([detalle()])

    assert error.value.status == 409
    assert "no está disponible" in error.value.message


async def test_validar_stock_insuficiente(monkeypatch):
    svc = PedidoService()
    monkeypatch.setattr(pedido_service_mod, "supabase", SupabaseStock({"nombre": "Lápiz", "stock_actual": 1}))

    with pytest.raises(HttpError) as error:
        await svc._validar_stock_detalles([detalle()])

    assert error.value.status == 409
    assert "Stock insuficiente" in error.value.message


async def test_confirmar_pedido_actualiza_total(monkeypatch):
    svc = PedidoService()
    pedido = build_pedido_model()
    update = AsyncMock(return_value=pedido)
    confirmar = AsyncMock(return_value=pedido)
    monkeypatch.setattr(svc, "get_pedido", AsyncMock())
    monkeypatch.setattr(pedido_service_mod.pedido_repository, "update", update)
    monkeypatch.setattr(pedido_service_mod.pedido_repository, "confirmar", confirmar)
    monkeypatch.setattr(pedido_service_mod.detalle_pedido_repository, "list_by_pedido", AsyncMock(return_value=[]))

    result = await svc.confirmar_pedido("p1", 99.0)

    update.assert_awaited_once()
    assert update.await_args.args[1].total == 99.0
    assert result["id_pedido"] == pedido.id_pedido


async def test_confirmar_pedido_maneja_errores_de_rpc(monkeypatch):
    svc = PedidoService()
    monkeypatch.setattr(svc, "get_pedido", AsyncMock())

    for code, expected in (
        ("GL014", "GL014"),
        ("GL011", "GL011"),
    ):
        exc = Exception(CONFIRMAR_MENSAJE)
        exc.code = code
        exc.message = "mensaje del servidor"
        monkeypatch.setattr(pedido_service_mod.pedido_repository, "confirmar", AsyncMock(side_effect=exc))

        with pytest.raises(HttpError) as error:
            await svc.confirmar_pedido("p1")

        assert error.value.status == 409
        assert expected == code


CONFIRMAR_MENSAJE = "fallo de la RPC"


async def test_repositorio_confirmar_ok(monkeypatch):
    pedido = build_pedido_model()
    monkeypatch.setattr(pedido_repo_mod, "supabase", FakeSupabase(RPC(data=pedido.model_dump(mode="json"))))

    result = await pedido_repo_mod.pedido_repository.confirmar("p1", dias_expiracion=3)

    assert result.id_pedido == pedido.id_pedido


async def test_repositorio_confirmar_propaga_error(monkeypatch):
    error = RuntimeError("fallo")
    monkeypatch.setattr(pedido_repo_mod, "supabase", FakeSupabase(RPC(error=error)))

    with pytest.raises(RuntimeError):
        await pedido_repo_mod.pedido_repository.confirmar("p1")


async def test_repositorio_registrar_resultado_ok(monkeypatch):
    notificacion = build_notificacion()
    monkeypatch.setattr(notif_repo_mod, "supabase", FakeSupabase(Query(data=notificacion.model_dump(mode="json"))))

    result = await notif_repo_mod.notificacion_repository.registrar_resultado(
        str(notificacion.id_notificacion), "ENVIADA", 1, None
    )

    assert result.id_notificacion == notificacion.id_notificacion


async def test_repositorio_registrar_resultado_propaga_error(monkeypatch):
    error = RuntimeError("fallo")
    monkeypatch.setattr(notif_repo_mod, "supabase", FakeSupabase(Query(error=error)))

    with pytest.raises(RuntimeError):
        await notif_repo_mod.notificacion_repository.registrar_resultado("n1", "FALLIDA", 3, "boom")
