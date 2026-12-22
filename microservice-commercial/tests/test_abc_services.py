from types import SimpleNamespace

from src.services.abc_classification_service import update_abc_classification
from src.services.abc_rotation_service import calculate_abc_rotation


class FakeQuery:
    def __init__(self, data=None, update_fn=None):
        self._data = data
        self._update_fn = update_fn

    def select(self, *a, **k): return self
    def eq(self, *a, **k): return self
    def gte(self, *a, **k): return self
    def lte(self, *a, **k): return self
    def update(self, payload):
        if self._update_fn:
            self._update_fn(payload)
        return self
    def execute(self):
        return SimpleNamespace(data=self._data)


class FakeSupabase:
    def __init__(self, handlers):
        self.handlers = handlers
        self.counts = {}

    def table(self, name):
        i = self.counts.get(name, 0)
        self.counts[name] = i + 1
        return self.handlers[name](i)


def classified(payloads, *, total_changed):
    """Manejador PRODUCTO: la primera llamada devuelve la lista; las siguientes son updates."""
    productos = [
        {"ID_PRODUCTO": "p1", "CODIGO_SKU": "A1", "NOMBRE": "Prod1"},
        {"ID_PRODUCTO": "p2", "CODIGO_SKU": "A2", "NOMBRE": "Prod2"},
        {"ID_PRODUCTO": "p3", "CODIGO_SKU": "A3", "NOMBRE": "Prod3"},
        {"ID_PRODUCTO": "p4", "CODIGO_SKU": "A4", "NOMBRE": "Prod4"},
    ]
    def handler(i):
        if i == 0:
            return FakeQuery(productos)
        return FakeQuery([], update_fn=lambda payload: payloads.append(payload))
    return handler


# -------- ABC classification --------

async def test_abc_classification_sin_productos(monkeypatch):
    sb = FakeSupabase({"PRODUCTO": lambda i: FakeQuery([])})
    monkeypatch.setattr("src.services.abc_classification_service.config", SimpleNamespace(supabase=sb))

    result = await update_abc_classification("2026-01-01", "2026-01-31")

    assert result.productos_actualizados == 0
    assert result.resumen["SIN_VENTAS"] == 0


async def test_abc_classification_con_ventas_y_sin_ventas(monkeypatch):
    payloads = []
    detalles = [
        {"ID_PRODUCTO": "p1", "CANTIDAD": 80, "PEDIDO": {"ESTADO_PEDIDO": "CONFIRMADO"}},
        {"ID_PRODUCTO": "p2", "CANTIDAD": 15, "PEDIDO": {"ESTADO_PEDIDO": "DESPACHADO"}},
        {"ID_PRODUCTO": "p3", "CANTIDAD": 5, "PEDIDO": {"ESTADO_PEDIDO": "ENTREGADO"}},
        {"ID_PRODUCTO": "p3", "CANTIDAD": 5, "PEDIDO": {"ESTADO_PEDIDO": "CANCELADO"}},
        {"ID_PRODUCTO": "p4", "CANTIDAD": 5, "PEDIDO": {"ESTADO_PEDIDO": "CANCELADO"}},
        {"ID_PRODUCTO": "p1", "CANTIDAD": 0, "PEDIDO": {"ESTADO_PEDIDO": "CONFIRMADO"}},
        {"ID_PRODUCTO": "fuera-de-catalogo", "CANTIDAD": 5, "PEDIDO": {"ESTADO_PEDIDO": "CONFIRMADO"}},
    ]
    sb = FakeSupabase({
        "PRODUCTO": classified(payloads, total_changed=4),
        "DETALLEPEDIDO": lambda i: FakeQuery(detalles),
    })
    monkeypatch.setattr("src.services.abc_classification_service.config", SimpleNamespace(supabase=sb))

    result = await update_abc_classification("2026-01-01", "2026-01-31")

    assert result.productos_actualizados == 4  # p1,p2,p3 + p4 sin ventas
    assert result.productos_para_revision == 1
    assert result.resumen == {"A": 1, "B": 1, "C": 1, "SIN_VENTAS": 1}
    clases = {p["CLASIFICACION_ABC"] for p in payloads}
    assert clases == {"A", "B", "C", None}


async def test_abc_classification_sin_detalles(monkeypatch):
    payloads = []
    sb = FakeSupabase({
        "PRODUCTO": classified(payloads, total_changed=1),
        "DETALLEPEDIDO": lambda i: FakeQuery([]),
    })
    monkeypatch.setattr("src.services.abc_classification_service.config", SimpleNamespace(supabase=sb))

    result = await update_abc_classification("2026-01-01", "2026-01-31")

    assert result.productos_actualizados == 4  # todos se marcan para revisión
    assert result.productos_para_revision == 4
    assert payloads == [{"CLASIFICACION_ABC": None}] * 4


# -------- ABC rotation --------

def rotation_sb(productos, detalles):
    return FakeSupabase({
        "PRODUCTO": lambda i: FakeQuery(productos),
        "DETALLEPEDIDO": lambda i: FakeQuery(detalles),
    })


async def test_abc_rotation_sin_productos(monkeypatch):
    monkeypatch.setattr(
        "src.services.abc_rotation_service.config",
        SimpleNamespace(supabase=rotation_sb([], [])),
    )

    result = await calculate_abc_rotation("2026-01-01", "2026-01-31")
    assert result.total_unidades_vendidas == 0
    assert result.productos == []


async def test_abc_rotation_con_ventas(monkeypatch):
    productos = [
        {"ID_PRODUCTO": "p1", "CODIGO_SKU": "A1", "NOMBRE": "Prod1"},
        {"ID_PRODUCTO": "p2", "CODIGO_SKU": "A2", "NOMBRE": "Prod2"},
        {"ID_PRODUCTO": "p3", "CODIGO_SKU": "A3", "NOMBRE": "Prod3"},
    ]
    detalles = [
        {"ID_PRODUCTO": "p1", "CANTIDAD": 80, "PEDIDO": {"ESTADO_PEDIDO": "CONFIRMADO"}},
        {"ID_PRODUCTO": "p2", "CANTIDAD": 15, "PEDIDO": {"ESTADO_PEDIDO": "DESPACHADO"}},
        {"ID_PRODUCTO": "p3", "CANTIDAD": 5, "PEDIDO": {"ESTADO_PEDIDO": "ENTREGADO"}},
        {"ID_PRODUCTO": "p1", "CANTIDAD": 5, "PEDIDO": {"ESTADO_PEDIDO": "CANCELADO"}},
        {"ID_PRODUCTO": "p1", "CANTIDAD": 5, "PEDIDO": {"ESTADO_PEDIDO": "PENDIENTE"}},
        {"ID_PRODUCTO": "p1", "CANTIDAD": 0, "PEDIDO": {"ESTADO_PEDIDO": "CONFIRMADO"}},
        {"ID_PRODUCTO": "fuera-de-catalogo", "CANTIDAD": 5, "PEDIDO": {"ESTADO_PEDIDO": "CONFIRMADO"}},
    ]
    monkeypatch.setattr(
        "src.services.abc_rotation_service.config",
        SimpleNamespace(supabase=rotation_sb(productos, detalles)),
    )

    result = await calculate_abc_rotation("2026-01-01", "2026-01-31")

    assert result.total_unidades_vendidas == 100
    clases = {p.codigo_sku: p.clasificacion for p in result.productos}
    assert clases == {"A1": "A", "A2": "B", "A3": "C"}
    assert result.resumen == {"A": 1, "B": 1, "C": 1}


async def test_abc_rotation_sin_detalles(monkeypatch):
    productos = [{"ID_PRODUCTO": "p1", "CODIGO_SKU": "A1", "NOMBRE": "Prod1"}]
    monkeypatch.setattr(
        "src.services.abc_rotation_service.config",
        SimpleNamespace(supabase=rotation_sb(productos, [])),
    )

    result = await calculate_abc_rotation("2026-01-01", "2026-01-31")

    assert result.total_unidades_vendidas == 0
    assert result.productos == []
