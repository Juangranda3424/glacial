from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

import pytest

from src.models.detalle_pedido import DetallePedidoCreate, DetallePedidoUpdate
from src.models.notificacion import NotificacionRecompraCreate, NotificacionRecompraUpdate
from src.models.pedido import PedidoCreate, PedidoUpdate
from src.models.perfil_consumo import PerfilConsumoCreate, PerfilConsumoUpdate
from src.models.proveedor import ProveedorCreate, ProveedorUpdate
from src.models.solicitud import SolicitudReabastecimientoCreate, SolicitudReabastecimientoUpdate
from src.repositories.detalle_pedido_repository import detalle_pedido_repository as detalle_repo
from src.repositories.notificacion_repository import notificacion_repository as notificacion_repo
from src.repositories.pedido_repository import pedido_repository as pedido_repo
from src.repositories.perfil_consumo_repository import perfil_consumo_repository as perfil_repo
from src.repositories.proveedor_repository import proveedor_repository as proveedor_repo
from src.repositories.solicitud_repository import solicitud_repository as solicitud_repo


class FakeQuery:
    """Imita la cadena fluida de supabase-py: registra cada llamada y devuelve el resultado en execute()."""

    def __init__(self, result):
        self.result = result
        self.table_name = None
        self.calls = []

    def table(self, name):
        self.table_name = name
        return self

    def execute(self):
        return self.result

    def __getattr__(self, name):
        def method(*args, **kwargs):
            self.calls.append((name, args, kwargs))
            return self

        return method

    def names(self):
        return [call[0] for call in self.calls]

    def call(self, name):
        return next(c for c in self.calls if c[0] == name)


def result(data=None, count=None, error=None):
    return SimpleNamespace(data=data, count=count, error=error)


def install(monkeypatch, module, query):
    monkeypatch.setattr(f"src.repositories.{module}.supabase", query)
    return query


NOW = datetime.now(timezone.utc).isoformat()

PEDIDO_ROW = {
    "id_pedido": str(uuid4()),
    "id_usuario_cliente": str(uuid4()),
    "estado_pedido": "PENDIENTE",
    "total": 10.0,
    "fecha_pedido": NOW,
}
DETALLE_ROW = {
    "id_detalle": str(uuid4()),
    "id_pedido": str(uuid4()),
    "id_producto": str(uuid4()),
    "cantidad": 2,
    "precio_unitario": 5.0,
    "subtotal": 10.0,
}
NOTIFICACION_ROW = {
    "id_notificacion": str(uuid4()),
    "id_usuario": str(uuid4()),
    "tipo_destinatario": "CLIENTE",
    "mensaje": "Hola",
    "estado_envio": "PENDIENTE",
    "fecha_envio": NOW,
}
PERFIL_ROW = {"id_perfil": str(uuid4()), "id_usuario": str(uuid4()), "consumo_semanal_ce": 3}
PROVEEDOR_ROW = {"id_proveedor": str(uuid4()), "id_persona": str(uuid4()), "ruc_proveedor": "20123456789"}
SOLICITUD_ROW = {
    "id_solicitud": str(uuid4()),
    "id_alerta_stock": str(uuid4()),
    "id_usuario_bodeguero": str(uuid4()),
    "cantidad_solicitada": 5,
    "estado_solicitud": "ENVIADA",
    "fecha_envio": NOW,
}

# (modulo, repositorio, tabla, columna id, fila, create, update, clase de id)
CRUD_CASES = {
    "pedido": (
        "pedido_repository",
        pedido_repo,
        "pedido",
        "id_pedido",
        PEDIDO_ROW,
        lambda: PedidoCreate(
            id_usuario_cliente=uuid4(), estado_pedido="PENDIENTE", total=10.0
        ),
        lambda: PedidoUpdate(estado_pedido="ENVIADO", total=None),
        {"estado_pedido": "ENVIADO"},
    ),
    "detalle": (
        "detalle_pedido_repository",
        detalle_repo,
        "detallepedido",
        "id_detalle",
        DETALLE_ROW,
        lambda: DetallePedidoCreate(
            id_pedido=uuid4(), id_producto=uuid4(), cantidad=2, precio_unitario=5.0, subtotal=10.0
        ),
        lambda: DetallePedidoUpdate(cantidad=4),
        {"cantidad": 4},
    ),
    "notificacion": (
        "notificacion_repository",
        notificacion_repo,
        "notificacionrecompra",
        "id_notificacion",
        NOTIFICACION_ROW,
        lambda: NotificacionRecompraCreate(
            id_usuario=uuid4(), tipo_destinatario="CLIENTE", mensaje="Hola", estado_envio="PENDIENTE"
        ),
        lambda: NotificacionRecompraUpdate(estado_envio="LEIDA"),
        {"estado_envio": "LEIDA"},
    ),
    "perfil": (
        "perfil_consumo_repository",
        perfil_repo,
        "perfilconsumocliente",
        "id_perfil",
        PERFIL_ROW,
        lambda: PerfilConsumoCreate(id_usuario=uuid4(), consumo_semanal_ce=3),
        lambda: PerfilConsumoUpdate(consumo_semanal_ce=7),
        {"consumo_semanal_ce": 7},
    ),
    "proveedor": (
        "proveedor_repository",
        proveedor_repo,
        "proveedor",
        "id_proveedor",
        PROVEEDOR_ROW,
        lambda: ProveedorCreate(id_persona=uuid4(), ruc_proveedor="20123456789"),
        lambda: ProveedorUpdate(ruc_proveedor="20999999999"),
        {"ruc_proveedor": "20999999999"},
    ),
    "solicitud": (
        "solicitud_repository",
        solicitud_repo,
        "solicitudreabastecimiento",
        "id_solicitud",
        SOLICITUD_ROW,
        lambda: SolicitudReabastecimientoCreate(
            id_alerta_stock=uuid4(), id_usuario_bodeguero=uuid4(), cantidad_solicitada=5, estado_solicitud="ENVIADA"
        ),
        lambda: SolicitudReabastecimientoUpdate(estado_solicitud="CERRADA"),
        {"estado_solicitud": "CERRADA"},
    ),
}

CASES = pytest.mark.parametrize("case", CRUD_CASES.values(), ids=CRUD_CASES.keys())
BOOM = RuntimeError("fallo de base de datos")


@CASES
async def test_create_inserta_y_devuelve_el_modelo(monkeypatch, case):
    module, repo, table, id_col, row, make_create, _, _ = case
    query = install(monkeypatch, module, FakeQuery(result(data=row)))
    entrada = make_create()

    creado = await repo.create(entrada)

    assert query.table_name == table
    assert query.call("insert")[1] == (entrada.model_dump(),)
    assert str(getattr(creado, id_col)) == row[id_col]


@CASES
async def test_create_propaga_el_error_de_supabase(monkeypatch, case):
    module, repo, _, _, row, make_create, _, _ = case
    install(monkeypatch, module, FakeQuery(result(data=row, error=BOOM)))

    with pytest.raises(RuntimeError, match="fallo de base de datos"):
        await repo.create(make_create())


@CASES
async def test_get_by_id_devuelve_el_primer_registro(monkeypatch, case):
    module, repo, table, id_col, row, _, _, _ = case
    query = install(monkeypatch, module, FakeQuery(result(data=[row])))

    encontrado = await repo.get_by_id("abc")

    assert query.table_name == table
    assert query.call("eq")[1] == (id_col, "abc")
    assert str(getattr(encontrado, id_col)) == row[id_col]


@CASES
@pytest.mark.parametrize("vacio", [[], None])
async def test_get_by_id_devuelve_none_si_no_hay_datos(monkeypatch, case, vacio):
    module, repo, *_ = case
    install(monkeypatch, module, FakeQuery(result(data=vacio)))

    assert await repo.get_by_id("abc") is None


@CASES
async def test_update_envia_solo_los_campos_con_valor(monkeypatch, case):
    module, repo, _, id_col, row, _, make_update, esperado = case
    query = install(monkeypatch, module, FakeQuery(result(data=row)))

    actualizado = await repo.update("abc", make_update())

    assert query.call("update")[1] == (esperado,)
    assert query.call("eq")[1] == (id_col, "abc")
    assert str(getattr(actualizado, id_col)) == row[id_col]


@CASES
async def test_update_propaga_el_error_de_supabase(monkeypatch, case):
    module, repo, _, _, row, _, make_update, _ = case
    install(monkeypatch, module, FakeQuery(result(data=row, error=BOOM)))

    with pytest.raises(RuntimeError):
        await repo.update("abc", make_update())


@CASES
async def test_delete_borra_por_id(monkeypatch, case):
    module, repo, table, id_col, *_ = case
    query = install(monkeypatch, module, FakeQuery(result()))

    assert await repo.delete("abc") is None

    assert query.table_name == table
    assert "delete" in query.names()
    assert query.call("eq")[1] == (id_col, "abc")


@CASES
async def test_delete_propaga_el_error_de_supabase(monkeypatch, case):
    module, repo, *_ = case
    install(monkeypatch, module, FakeQuery(result(error=BOOM)))

    with pytest.raises(RuntimeError):
        await repo.delete("abc")


# ---- list (paginación y filtros) ----

LIST_CASES = {
    "pedido": ("pedido_repository", pedido_repo, "fecha_pedido"),
    "notificacion": ("notificacion_repository", notificacion_repo, "fecha_envio"),
    "solicitud": ("solicitud_repository", solicitud_repo, "fecha_envio"),
}


@pytest.mark.parametrize("name", LIST_CASES)
async def test_list_pagina_y_ordena(monkeypatch, name):
    module, repo, order_col = LIST_CASES[name]
    query = install(monkeypatch, module, FakeQuery(result(data=[{"a": 1}], count=41)))

    page = await repo.list(page=3, limit=10)

    assert query.call("range")[1] == (20, 29)
    assert query.call("order") == ("order", (order_col,), {"ascending": False})
    assert "eq" not in query.names()
    assert (page.data, page.total, page.page, page.limit) == ([{"a": 1}], 41, 3, 10)


async def test_list_pedido_aplica_todos_los_filtros(monkeypatch):
    query = install(monkeypatch, "pedido_repository", FakeQuery(result(data=[], count=None)))

    page = await pedido_repo.list(id_cliente="c1", id_vendedor="v1", estado="ENVIADO")

    filtros = [c[1] for c in query.calls if c[0] == "eq"]
    assert filtros == [("id_usuario_cliente", "c1"), ("id_usuario_vendedor", "v1"), ("estado_pedido", "ENVIADO")]
    assert page.total == 0


async def test_list_notificacion_filtra_por_usuario(monkeypatch):
    query = install(monkeypatch, "notificacion_repository", FakeQuery(result(data=[], count=0)))

    await notificacion_repo.list(id_usuario="u1")

    assert query.call("eq")[1] == ("id_usuario", "u1")


async def test_list_solicitud_filtra_por_proveedor_y_estado(monkeypatch):
    query = install(monkeypatch, "solicitud_repository", FakeQuery(result(data=[], count=0)))

    await solicitud_repo.list(id_proveedor="p1", estado="ENVIADA")

    filtros = [c[1] for c in query.calls if c[0] == "eq"]
    assert filtros == [("id_proveedor", "p1"), ("estado_solicitud", "ENVIADA")]


async def test_list_perfil_ordena_con_nulos_al_final(monkeypatch):
    query = install(monkeypatch, "perfil_consumo_repository", FakeQuery(result(data=[], count=5)))

    page = await perfil_repo.list(page=2, limit=2)

    assert query.call("range")[1] == (2, 3)
    assert query.call("order") == ("order", ("fecha_ultima_compra",), {"nulls_last": True})
    assert page.total == 5


async def test_list_proveedor_solo_activos(monkeypatch):
    query = install(monkeypatch, "proveedor_repository", FakeQuery(result(data=[], count=1)))

    await proveedor_repo.list(only_active=True)

    assert query.call("eq")[1] == ("persona->>estado", True)
    assert query.call("order")[1] == ("ruc_proveedor",)


async def test_list_proveedor_sin_filtro_de_activos(monkeypatch):
    query = install(monkeypatch, "proveedor_repository", FakeQuery(result(data=[], count=1)))

    await proveedor_repo.list()

    assert "eq" not in query.names()


# ---- métodos propios de cada repositorio ----


async def test_perfil_get_by_usuario(monkeypatch):
    query = install(monkeypatch, "perfil_consumo_repository", FakeQuery(result(data=[PERFIL_ROW])))

    perfil = await perfil_repo.get_by_usuario("u1")

    assert query.call("eq")[1] == ("id_usuario", "u1")
    assert str(perfil.id_perfil) == PERFIL_ROW["id_perfil"]


async def test_perfil_get_by_usuario_sin_datos(monkeypatch):
    install(monkeypatch, "perfil_consumo_repository", FakeQuery(result(data=[])))

    assert await perfil_repo.get_by_usuario("u1") is None


async def test_perfil_update_by_usuario(monkeypatch):
    query = install(monkeypatch, "perfil_consumo_repository", FakeQuery(result(data=PERFIL_ROW)))

    await perfil_repo.update_by_usuario("u1", PerfilConsumoUpdate(frecuencia_dias_fc=2.5))

    assert query.call("update")[1] == ({"frecuencia_dias_fc": 2.5},)
    assert query.call("eq")[1] == ("id_usuario", "u1")


async def test_perfil_update_by_usuario_propaga_el_error(monkeypatch):
    install(monkeypatch, "perfil_consumo_repository", FakeQuery(result(data=PERFIL_ROW, error=BOOM)))

    with pytest.raises(RuntimeError):
        await perfil_repo.update_by_usuario("u1", PerfilConsumoUpdate(consumo_semanal_ce=1))


async def test_proveedor_get_by_ruc(monkeypatch):
    query = install(monkeypatch, "proveedor_repository", FakeQuery(result(data=[PROVEEDOR_ROW])))

    proveedor = await proveedor_repo.get_by_ruc("20123456789")

    assert query.call("eq")[1] == ("ruc_proveedor", "20123456789")
    assert proveedor.ruc_proveedor == "20123456789"


async def test_proveedor_get_by_ruc_sin_datos(monkeypatch):
    install(monkeypatch, "proveedor_repository", FakeQuery(result(data=None)))

    assert await proveedor_repo.get_by_ruc("x") is None


async def test_detalle_list_by_pedido(monkeypatch):
    query = install(monkeypatch, "detalle_pedido_repository", FakeQuery(result(data=[DETALLE_ROW, DETALLE_ROW])))

    detalles = await detalle_repo.list_by_pedido("p1")

    assert query.call("eq")[1] == ("id_pedido", "p1")
    assert len(detalles) == 2
    assert detalles[0].cantidad == 2


@pytest.mark.parametrize("vacio", [[], None])
async def test_detalle_list_by_pedido_sin_datos(monkeypatch, vacio):
    install(monkeypatch, "detalle_pedido_repository", FakeQuery(result(data=vacio)))

    assert await detalle_repo.list_by_pedido("p1") == []


async def test_detalle_delete_by_pedido(monkeypatch):
    query = install(monkeypatch, "detalle_pedido_repository", FakeQuery(result()))

    assert await detalle_repo.delete_by_pedido("p1") is None

    assert "delete" in query.names()
    assert query.call("eq")[1] == ("id_pedido", "p1")


async def test_detalle_delete_by_pedido_propaga_el_error(monkeypatch):
    install(monkeypatch, "detalle_pedido_repository", FakeQuery(result(error=BOOM)))

    with pytest.raises(RuntimeError):
        await detalle_repo.delete_by_pedido("p1")
