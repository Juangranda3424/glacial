from datetime import date, timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

import src.services.perfil_consumo_service as modulo
from src.services.perfil_consumo_service import PerfilConsumoService

U1, U2, G1, G2, V1 = (str(uuid4()) for _ in range(5))


class Query:
    def __init__(self, data=None):
        self.data = data or []
        self.not_ = self
        self.filters = []

    def select(self, *a, **k): return self
    def eq(self, key, value):
        self.filters.append((key, value))
        return self
    def in_(self, key, values):
        self.filters.append((key, tuple(values)))
        return self
    def is_(self, *a, **k): return self
    def neq(self, *a, **k): return self
    def order(self, *a, **k): return self
    def limit(self, *a, **k): return self

    def execute(self):
        data = self.data
        for key, value in self.filters:
            if isinstance(value, tuple):
                data = [row for row in data if key not in row or row.get(key) in value]
            else:
                data = [row for row in data if key not in row or row.get(key) == value]
        return SimpleNamespace(data=data)


class FakeSupabase:
    def __init__(self, responses):
        self.responses = responses
        self.calls = []

    def table(self, name):
        self.calls.append(name)
        data = self.responses.get(name, [])
        if callable(data):
            data = data()
        return Query(data)


@pytest.fixture
def service(monkeypatch):
    svc = PerfilConsumoService()
    monkeypatch.setattr(modulo, "supabase", FakeSupabase({}))
    monkeypatch.setattr(modulo, "perfil_consumo_repository", SimpleNamespace(
        get_by_usuario=AsyncMock(return_value=None),
        create=AsyncMock(side_effect=lambda x: x),
        update_by_usuario=AsyncMock(return_value=SimpleNamespace()),
    ))
    monkeypatch.setattr(modulo, "notificacion_repository", SimpleNamespace(create=AsyncMock()))
    return svc


def test_parse_fecha(service):
    from datetime import datetime

    assert service._parse_fecha(None) is None
    assert service._parse_fecha(datetime(2026, 1, 2, 10, 0)) == date(2026, 1, 2)
    assert service._parse_fecha(date(2026, 1, 3)) == date(2026, 1, 3)
    assert service._parse_fecha("2026-01-04T10:00:00Z") == date(2026, 1, 4)
    assert service._parse_fecha("fecha-invalida") is None


async def test_listar_clientes_activos_sin_rol(service, monkeypatch):
    monkeypatch.setattr(modulo, "supabase", FakeSupabase({"rol": []}))
    assert await service._listar_clientes_activos() == []


async def test_listar_clientes_activos(service, monkeypatch):
    monkeypatch.setattr(modulo, "supabase", FakeSupabase({"rol": [{"id_rol": 1}], "usuariorol": []}))
    assert await service._listar_clientes_activos() == []

    monkeypatch.setattr(modulo, "supabase", FakeSupabase({
        "rol": [{"id_rol": 1}],
        "usuariorol": [{"id_usuario": U1}, {"id_usuario": U2}],
        "usuario": [
            {"id_usuario": U1, "username": "ana", "estado": True, "id_persona": "p1"},
            {"id_usuario": U2, "username": "bob", "estado": True, "id_persona": None},
        ],
        "persona": [
            {"id_persona": "p1", "nombres": "Ana", "apellidos": "López", "correo": "ana@example.com"},
        ],
    }))

    clientes = await service._listar_clientes_activos()

    assert clientes == [
        {"id_usuario": U1, "nombre": "Ana López", "correo": "ana@example.com"},
        {"id_usuario": U2, "nombre": "bob", "correo": None},
    ]


async def test_listar_clientes_sin_personas(service, monkeypatch):
    monkeypatch.setattr(modulo, "supabase", FakeSupabase({
        "rol": [{"id_rol": 1}],
        "usuariorol": [{"id_usuario": U2}],
        "usuario": [{"id_usuario": U2, "username": "bob", "estado": True, "id_persona": None}],
    }))

    assert await service._listar_clientes_activos() == [
        {"id_usuario": U2, "nombre": "bob", "correo": None},
    ]


async def test_obtener_gerentes_activos(service, monkeypatch):
    monkeypatch.setattr(modulo, "supabase", FakeSupabase({"rol": []}))
    assert await service._obtener_gerentes_activos() == []

    monkeypatch.setattr(modulo, "supabase", FakeSupabase({"rol": [{"id_rol": 2}], "usuariorol": [{"id_usuario": G1}]}))
    assert await service._obtener_gerentes_activos() == []

    sin_usuario = str(uuid4())
    respuestas = {
        "rol": [{"id_rol": 2}],
        "usuariorol": [{"id_usuario": G1}, {"id_usuario": G2}, {"id_usuario": sin_usuario}],
        "usuario": lambda: [
            {"id_usuario": G1, "estado": True},
            {"id_usuario": G2, "estado": False},
        ],
    }
    monkeypatch.setattr(modulo, "supabase", FakeSupabase(respuestas))
    assert await service._obtener_gerentes_activos() == [G1]


async def test_vendedor_asignado(service, monkeypatch):
    monkeypatch.setattr(modulo, "supabase", FakeSupabase({"pedido": []}))
    assert await service._obtener_vendedor_asignado(U1) is None

    monkeypatch.setattr(modulo, "supabase", FakeSupabase({"pedido": [{"id_usuario_vendedor": V1}]}))
    assert await service._obtener_vendedor_asignado(U1) == V1


async def test_generar_sugerencias_sin_clientes(service, monkeypatch):
    monkeypatch.setattr(service, "_listar_clientes_activos", AsyncMock(return_value=[]))
    monkeypatch.setattr(service, "_obtener_gerentes_activos", AsyncMock(return_value=[]))

    resultado = await service.generar_sugerencias_semanales()

    assert resultado["clientes_procesados"] == 0


async def test_generar_sugerencias_cliente_sin_pedidos(service, monkeypatch):
    monkeypatch.setattr(service, "_listar_clientes_activos", AsyncMock(return_value=[{"id_usuario": U1, "nombre": "Ana"}]))
    monkeypatch.setattr(service, "_obtener_gerentes_activos", AsyncMock(return_value=[]))
    monkeypatch.setattr(modulo, "supabase", FakeSupabase({"pedido": []}))

    resultado = await service.generar_sugerencias_semanales()

    assert resultado["clientes_procesados"] == 0


async def test_generar_sugerencias_fechas_invalidas(service, monkeypatch):
    monkeypatch.setattr(service, "_listar_clientes_activos", AsyncMock(return_value=[{"id_usuario": U1, "nombre": "Ana"}]))
    monkeypatch.setattr(service, "_obtener_gerentes_activos", AsyncMock(return_value=[]))
    monkeypatch.setattr(modulo, "supabase", FakeSupabase({"pedido": [{"fecha_pedido": "fecha-invalida"}]}))

    resultado = await service.generar_sugerencias_semanales()

    assert resultado["clientes_procesados"] == 0


async def test_generar_sugerencias_un_pedido_reciente(service, monkeypatch):
    hoy = date.today()
    ultima = hoy - timedelta(days=3)
    monkeypatch.setattr(service, "_listar_clientes_activos", AsyncMock(return_value=[{"id_usuario": U1, "nombre": "Ana"}]))
    monkeypatch.setattr(service, "_obtener_gerentes_activos", AsyncMock(return_value=[]))
    monkeypatch.setattr(modulo, "supabase", FakeSupabase({"pedido": [{"fecha_pedido": ultima.isoformat()}]}))

    create_repo = AsyncMock()
    modulo.perfil_consumo_repository.create = create_repo

    resultado = await service.generar_sugerencias_semanales()

    assert resultado["clientes_procesados"] == 1
    assert resultado["sugerencias"] == []
    assert create_repo.await_count == 1


async def test_generar_sugerencias_varios_pedidos_con_vendedor(service, monkeypatch):
    hoy = date.today()
    ultima = hoy - timedelta(days=20)
    pedidos = [
        {"fecha_pedido": (ultima - timedelta(days=10)).isoformat()},
        {"fecha_pedido": ultima.isoformat()},
    ]
    monkeypatch.setattr(service, "_listar_clientes_activos", AsyncMock(return_value=[{"id_usuario": U1, "nombre": "Ana"}]))
    monkeypatch.setattr(service, "_obtener_gerentes_activos", AsyncMock(return_value=[G1]))
    monkeypatch.setattr(service, "_obtener_vendedor_asignado", AsyncMock(return_value=V1))
    monkeypatch.setattr(modulo, "supabase", FakeSupabase({"pedido": pedidos}))
    modulo.perfil_consumo_repository.get_by_usuario = AsyncMock(return_value=SimpleNamespace())
    update_repo = AsyncMock()
    modulo.perfil_consumo_repository.update_by_usuario = update_repo

    resultado = await service.generar_sugerencias_semanales()

    assert resultado["sugerencias_generadas"] == 1
    assert resultado["notificaciones_creadas"] == 1
    update_repo.assert_awaited_once()
    sugerencia = resultado["sugerencias"][0]
    assert sugerencia["destinatario_tipo"] == "VENDEDOR"
    assert sugerencia["destinatario_id"] == V1


async def test_generar_sugerencias_vencida_sin_vendedor_con_gerentes(service, monkeypatch):
    hoy = date.today()
    ultima = hoy - timedelta(days=40)
    pedidos = [
        {"fecha_pedido": (ultima - timedelta(days=5)).isoformat()},
        {"fecha_pedido": ultima.isoformat()},
    ]
    monkeypatch.setattr(service, "_listar_clientes_activos", AsyncMock(return_value=[{"id_usuario": U1, "nombre": None}]))
    monkeypatch.setattr(service, "_obtener_gerentes_activos", AsyncMock(return_value=[G1, G2]))
    monkeypatch.setattr(service, "_obtener_vendedor_asignado", AsyncMock(return_value=None))
    monkeypatch.setattr(modulo, "supabase", FakeSupabase({"pedido": pedidos}))
    modulo.perfil_consumo_repository.get_by_usuario = AsyncMock(return_value=None)

    resultado = await service.generar_sugerencias_semanales()

    sugerencia = resultado["sugerencias"][0]
    assert sugerencia["destinatario_tipo"] == "GERENTE"
    assert sugerencia["destinatario_id"] == G1
    assert "vencida" in modulo.notificacion_repository.create.await_args.args[0].mensaje
    assert resultado["notificaciones_creadas"] == 2


async def test_generar_sugerencias_sin_gerentes(service, monkeypatch):
    hoy = date.today()
    ultima = hoy - timedelta(days=20)
    pedidos = [
        {"fecha_pedido": (ultima - timedelta(days=10)).isoformat()},
        {"fecha_pedido": ultima.isoformat()},
    ]
    monkeypatch.setattr(service, "_listar_clientes_activos", AsyncMock(return_value=[{"id_usuario": U1, "nombre": "Ana"}]))
    monkeypatch.setattr(service, "_obtener_gerentes_activos", AsyncMock(return_value=[]))
    monkeypatch.setattr(service, "_obtener_vendedor_asignado", AsyncMock(return_value=None))
    monkeypatch.setattr(modulo, "supabase", FakeSupabase({"pedido": pedidos}))
    modulo.perfil_consumo_repository.get_by_usuario = AsyncMock(return_value=None)

    resultado = await service.generar_sugerencias_semanales()

    sugerencia = resultado["sugerencias"][0]
    assert sugerencia["destinatario_id"] is None
    assert resultado["notificaciones_creadas"] == 0


async def test_generar_sugerencias_en_0_a_7_dias(service, monkeypatch):
    hoy = date.today()
    ultima = hoy - timedelta(days=10)
    pedidos = [
        {"fecha_pedido": (ultima - timedelta(days=12)).isoformat()},
        {"fecha_pedido": ultima.isoformat()},
    ]
    monkeypatch.setattr(service, "_listar_clientes_activos", AsyncMock(return_value=[{"id_usuario": U1, "nombre": "Ana"}]))
    monkeypatch.setattr(service, "_obtener_gerentes_activos", AsyncMock(return_value=[G1]))
    monkeypatch.setattr(service, "_obtener_vendedor_asignado", AsyncMock(return_value=None))
    monkeypatch.setattr(modulo, "supabase", FakeSupabase({"pedido": pedidos}))
    modulo.perfil_consumo_repository.get_by_usuario = AsyncMock(return_value=None)

    resultado = await service.generar_sugerencias_semanales()

    sugerencia = resultado["sugerencias"][0]
    assert 0 <= sugerencia["dias_para_agotarse"] <= 7
    assert "días)" in modulo.notificacion_repository.create.await_args.args[0].mensaje
