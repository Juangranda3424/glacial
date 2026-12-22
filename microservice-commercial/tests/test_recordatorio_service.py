from datetime import date
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

import src.services.recordatorio_service as modulo
from src.services.recordatorio_service import RecordatorioService
from src.services.email_service import EmailBounceError, EmailTemporaryError


class Query:
    def __init__(self, data=None):
        self.data = data
        self.not_ = self

    def select(self, *a, **k): return self
    def eq(self, *a, **k): return self
    def is_(self, *a, **k): return self
    def neq(self, *a, **k): return self
    def order(self, *a, **k): return self
    def limit(self, *a, **k): return self
    def in_(self, *a, **k): return self
    def execute(self): return SimpleNamespace(data=self.data)


class FakeSupabase:
    def __init__(self, responses):
        self.responses = responses

    def table(self, name):
        return Query(self.responses.get(name, []))


@pytest.fixture
def service(monkeypatch):
    svc = RecordatorioService()
    monkeypatch.setattr(modulo, "supabase", FakeSupabase({}))
    monkeypatch.setattr(modulo, "notificacion_repository", SimpleNamespace(
        create=AsyncMock(side_effect=lambda _: SimpleNamespace(id_notificacion="n1")),
        registrar_resultado=AsyncMock(),
    ))
    monkeypatch.setattr(modulo, "send_email", AsyncMock())
    monkeypatch.setattr(modulo.asyncio, "sleep", AsyncMock())
    return svc


def test_parse_fecha(service):
    from datetime import datetime

    assert service._parse_fecha(None) is None
    assert service._parse_fecha(datetime(2026, 1, 2, 10, 0)) == date(2026, 1, 2)
    assert service._parse_fecha(date(2026, 1, 3)) == date(2026, 1, 3)
    assert service._parse_fecha("2026-01-04T10:00:00Z") == date(2026, 1, 4)
    assert service._parse_fecha("no-es-fecha") is None


async def test_perfiles_proximos_filtra(service, monkeypatch):
    hoy = date(2026, 1, 10)
    monkeypatch.setattr(modulo, "supabase", FakeSupabase({
        "perfilconsumocliente": [
            {"id_usuario": str(uuid4()), "fecha_estimada_agotamiento": "2026-01-12"},
            {"id_usuario": str(uuid4()), "fecha_estimada_agotamiento": "2026-01-20"},
            {"id_usuario": str(uuid4()), "fecha_estimada_agotamiento": None},
            {"id_usuario": str(uuid4()), "fecha_estimada_agotamiento": "fecha-invalida"},
        ],
    }))

    proximos = await service._perfiles_proximos(hoy)

    assert len(proximos) == 1


async def test_correo_cliente(service, monkeypatch):
    monkeypatch.setattr(modulo, "supabase", FakeSupabase({"usuario": []}))
    assert await service._correo_cliente(str(uuid4())) is None

    monkeypatch.setattr(modulo, "supabase", FakeSupabase({"usuario": [{"estado": False, "id_persona": "p1"}]}))
    assert await service._correo_cliente(str(uuid4())) is None

    monkeypatch.setattr(modulo, "supabase", FakeSupabase({"usuario": [{"estado": True, "id_persona": None}]}))
    assert await service._correo_cliente(str(uuid4())) is None

    monkeypatch.setattr(modulo, "supabase", FakeSupabase({
        "usuario": [{"estado": True, "id_persona": "p1"}],
        "persona": [],
    }))
    assert await service._correo_cliente(str(uuid4())) is None

    monkeypatch.setattr(modulo, "supabase", FakeSupabase({
        "usuario": [{"estado": True, "id_persona": "p1"}],
        "persona": [{"correo": "cliente@example.com"}],
    }))
    assert await service._correo_cliente(str(uuid4())) == "cliente@example.com"


async def test_productos_recurrentes(service, monkeypatch):
    monkeypatch.setattr(modulo, "supabase", FakeSupabase({"pedido": []}))
    assert await service._productos_recurrentes(str(uuid4())) == []

    monkeypatch.setattr(modulo, "supabase", FakeSupabase({
        "pedido": [{"id_pedido": "p1"}, {"id_pedido": "p2"}],
        "detallepedido": [
            {"id_producto": "x", "cantidad": 2, "producto": {"nombre": "Leche", "codigo_sku": "LK"}},
            {"id_producto": "x", "cantidad": 1, "producto": None},
            {"id_producto": "y", "cantidad": 0, "producto": {}},
        ],
    }))

    productos = await service._productos_recurrentes(str(uuid4()))

    assert productos[0]["nombre"] == "Leche"
    assert productos[0]["cantidad"] == 3
    assert productos[0]["compras"] == 2
    assert productos[0]["sku"] == "LK"


def test_carrito_url_y_mensaje(service):
    assert service._carrito_url([]) == "http://localhost:5173/catalogo"
    url = service._carrito_url([{"sku": "A1"}, {"sku": None}, {"sku": "B2"}])
    assert url == "http://localhost:5173/catalogo?sugerido=A1,B2"

    mensaje = service._mensaje("u1", date(2026, 1, 12), [{"nombre": "Leche", "cantidad": 2}], url)
    assert "2026-01-12" in mensaje
    assert "Leche (x2)" in mensaje
    assert "u1" in mensaje
    mensaje_vacio = service._mensaje("u1", date(2026, 1, 12), [], url)
    assert "Productos recurrentes" not in mensaje_vacio


async def test_enviar_con_reintentos(service):
    mensaje = SimpleNamespace(to="x", subject="s", body="b")

    modulo.send_email.reset_mock()
    assert await service._enviar_con_reintentos(mensaje) == ("ENVIADO", 1, None)

    modulo.send_email.side_effect = EmailBounceError("rebote")
    assert await service._enviar_con_reintentos(mensaje) == ("REBOTADO", 1, "rebote")

    modulo.send_email.side_effect = [EmailTemporaryError("t1"), EmailTemporaryError("t2"), None]
    assert await service._enviar_con_reintentos(mensaje) == ("ENVIADO", 3, None)

    modulo.send_email.side_effect = EmailTemporaryError("siempre")
    assert await service._enviar_con_reintentos(mensaje) == ("FALLIDO", 3, "siempre")

    #El bucle termina con FALLIDO sin error cuando no se registró ningún Estado
    modulo.send_email.side_effect = None
    modulo.MAX_INTENTOS = 0
    assert await service._enviar_con_reintentos(mensaje) == ("FALLIDO", 0, None)
    modulo.MAX_INTENTOS = 3


async def test_enviar_recordatorios(service, monkeypatch):
    monkeypatch.setattr(modulo, "date", SimpleNamespace(today=lambda: date(2026, 1, 10)))
    monkeypatch.setattr(service, "_perfiles_proximos", AsyncMock(return_value=[
        ({"id_usuario": str(uuid4())}, date(2026, 1, 12)),
        ({"id_usuario": str(uuid4())}, date(2026, 1, 12)),
        ({"id_usuario": str(uuid4())}, date(2026, 1, 12)),
        ({"id_usuario": str(uuid4())}, date(2026, 1, 12)),
    ]))
    monkeypatch.setattr(service, "_correo_cliente", AsyncMock(side_effect=[
        "u1@example.com", None, "u3@example.com", "u4@example.com",
    ]))
    monkeypatch.setattr(service, "_productos_recurrentes", AsyncMock(return_value=[]))
    monkeypatch.setattr(service, "_enviar_con_reintentos", AsyncMock(side_effect=[
        ("ENVIADO", 1, None),
        ("REBOTADO", 1, "rebote"),
        ("FALLIDO", 3, "error"),
    ]))

    resultado = await service.enviar_recordatorios()

    assert resultado["clientes_proximos"] == 4
    assert resultado["encolados"] == 3
    assert resultado["enviados"] == 1
    assert resultado["rebotados"] == 1
    assert resultado["fallidos"] == 1
    assert modulo.notificacion_repository.registrar_resultado.await_count == 3


async def test_enviar_recordatorios_fallo_en_cola(service, monkeypatch):
    monkeypatch.setattr(modulo, "date", SimpleNamespace(today=lambda: date(2026, 1, 10)))
    monkeypatch.setattr(service, "_perfiles_proximos", AsyncMock(return_value=[
        ({"id_usuario": str(uuid4())}, date(2026, 1, 12)),
    ]))
    monkeypatch.setattr(service, "_correo_cliente", AsyncMock(return_value="u1@example.com"))
    monkeypatch.setattr(service, "_productos_recurrentes", AsyncMock(return_value=[]))
    monkeypatch.setattr(service, "_enviar_con_reintentos", AsyncMock(side_effect=RuntimeError("boom")))
    monkeypatch.setattr(modulo.notificacion_repository, "registrar_resultado", AsyncMock())

    resultado = await service.enviar_recordatorios()

    assert resultado["fallidos"] == 1
