from datetime import datetime, timezone
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from src.models.common import Page
from src.models.detalle_pedido import DetallePedido
from src.models.pedido import Pedido

PEDIDO_REPO = "src.services.pedido_service.pedido_repository"
DETALLE_REPO = "src.services.pedido_service.detalle_pedido_repository"
BASE = "/api/pedidos/"
SUB = "11111111-1111-1111-1111-111111111111"


def build_pedido(**overrides):
    data = {
        "id_pedido": uuid4(), "id_usuario_cliente": SUB, "estado_pedido": "borrador",
        "total": 10.0, "fecha_pedido": datetime.now(timezone.utc),
    }
    data.update(overrides)
    return Pedido(**data)


def build_detalle(pedido, **overrides):
    data = {"id_detalle": uuid4(), "id_pedido": pedido.id_pedido, "id_producto": uuid4(),
            "cantidad": 2, "precio_unitario": 5.0, "subtotal": 10.0}
    data.update(overrides)
    return DetallePedido(**data)


def stub(monkeypatch, target, method, **kwargs):
    mock = AsyncMock(**kwargs)
    monkeypatch.setattr(f"{target}.{method}", mock)
    return mock


def stub_pedido_existente(monkeypatch, pedido):
    stub(monkeypatch, PEDIDO_REPO, "get_by_id", return_value=pedido)
    stub(monkeypatch, DETALLE_REPO, "list_by_pedido", return_value=[build_detalle(pedido)])


def test_cliente_lista_solo_sus_pedidos(client, auth_headers, monkeypatch):
    listar = stub(monkeypatch, PEDIDO_REPO, "list", return_value=Page(data=[], total=0, page=1, limit=20))

    response = client.get(f"{BASE}?id_cliente=otro", headers=auth_headers(["CLIENTE"]))

    assert response.status_code == 200
    listar.assert_awaited_once_with(page=1, limit=20, id_cliente=SUB, id_vendedor=None, estado=None)


def test_vendedor_lista_solo_sus_pedidos(client, auth_headers, monkeypatch):
    listar = stub(monkeypatch, PEDIDO_REPO, "list", return_value=Page(data=[], total=0, page=1, limit=20))

    client.get(f"{BASE}?id_vendedor=otro&estado=aprobado", headers=auth_headers(["VENDEDOR"]))

    listar.assert_awaited_once_with(page=1, limit=20, id_cliente=None, id_vendedor=SUB, estado="aprobado")


def test_admin_lista_con_filtros_libres(client, auth_headers, monkeypatch):
    listar = stub(monkeypatch, PEDIDO_REPO, "list", return_value=Page(data=[], total=0, page=1, limit=20))

    client.get(f"{BASE}?id_cliente=c1&id_vendedor=v1", headers=auth_headers(["ADMIN"]))

    listar.assert_awaited_once_with(page=1, limit=20, id_cliente="c1", id_vendedor="v1", estado=None)


def test_obtener_pedido_incluye_detalles(client, auth_headers, monkeypatch):
    pedido = build_pedido()
    stub_pedido_existente(monkeypatch, pedido)

    response = client.get(f"{BASE}{pedido.id_pedido}", headers=auth_headers(["CLIENTE"]))

    assert response.status_code == 200
    body = response.json()
    assert body["id_pedido"] == str(pedido.id_pedido)
    assert len(body["detalles"]) == 1
    assert body["detalles"][0]["subtotal"] == 10.0


def test_obtener_pedido_inexistente_404(client, auth_headers, monkeypatch):
    stub(monkeypatch, PEDIDO_REPO, "get_by_id", return_value=None)

    response = client.get(f"{BASE}{uuid4()}", headers=auth_headers())

    assert response.status_code == 404
    assert response.json() == {"message": "Pedido no encontrado"}


def test_crear_pedido_con_datos_invalidos_422(client, auth_headers):
    body = {"id_usuario_cliente": SUB, "estado_pedido": "borrador", "detalles": []}

    response = client.post(BASE, json=body, headers=auth_headers(["ADMIN"]))

    assert response.status_code == 422


def test_crear_pedido_con_cantidad_cero_422(client, auth_headers):
    body = {
        "id_usuario_cliente": SUB, "estado_pedido": "borrador",
        "detalles": [{"id_producto": str(uuid4()), "cantidad": 0, "precio_unitario": 5}],
    }

    assert client.post(BASE, json=body, headers=auth_headers(["ADMIN"])).status_code == 422


@pytest.mark.xfail(
    reason='BUG: pedido_service.py:30 asigna detalle.id_pedido sobre DetallePedidoCreateDTO, que no tiene ese campo '
           '(ValueError); POST /api/pedidos/ responde 500',
    strict=False,
)
def test_crear_pedido_calcula_total_y_detalles(client, auth_headers, monkeypatch):
    pedido = build_pedido(total=0.0)
    stub(monkeypatch, PEDIDO_REPO, "create", return_value=pedido)
    stub(monkeypatch, PEDIDO_REPO, "update", return_value=build_pedido(id_pedido=pedido.id_pedido, total=25.0))
    stub(monkeypatch, DETALLE_REPO, "create", side_effect=lambda d: build_detalle(pedido, cantidad=d.cantidad))
    body = {
        "id_usuario_cliente": str(uuid4()), "estado_pedido": "borrador",
        "detalles": [{"id_producto": str(uuid4()), "cantidad": 5, "precio_unitario": 5.0}],
    }

    response = client.post(BASE, json=body, headers=auth_headers(["CLIENTE"]))

    assert response.status_code == 200
    assert response.json()["total"] == 25.0
    assert len(response.json()["detalles"]) == 1


def test_actualizar_pedido_como_admin(client, auth_headers, monkeypatch):
    pedido = build_pedido(id_usuario_cliente=uuid4())
    stub_pedido_existente(monkeypatch, pedido)
    actualizar = stub(monkeypatch, PEDIDO_REPO, "update", return_value=pedido)

    response = client.patch(
        f"{BASE}{pedido.id_pedido}", json={"estado_pedido": "aprobado", "total": 99},
        headers=auth_headers(["ADMIN"]),
    )

    assert response.status_code == 200
    cambios = actualizar.await_args.args[1]
    assert (cambios.estado_pedido, cambios.total) == ("aprobado", 99)


def test_bodeguero_solo_cambia_estado(client, auth_headers, monkeypatch):
    pedido = build_pedido(id_usuario_cliente=uuid4())
    stub_pedido_existente(monkeypatch, pedido)
    actualizar = stub(monkeypatch, PEDIDO_REPO, "update", return_value=pedido)

    response = client.patch(
        f"{BASE}{pedido.id_pedido}", json={"estado_pedido": "despachado", "total": 1},
        headers=auth_headers(["BODEGUERO"]),
    )

    assert response.status_code == 200
    cambios = actualizar.await_args.args[1]
    assert cambios.estado_pedido == "despachado"
    assert cambios.total is None


def test_bodeguero_sin_estado_400(client, auth_headers, monkeypatch):
    stub_pedido_existente(monkeypatch, build_pedido())

    response = client.patch(f"{BASE}{uuid4()}", json={"total": 1}, headers=auth_headers(["BODEGUERO"]))

    assert response.status_code == 400
    assert response.json() == {"message": "Debes indicar el estado del pedido"}


def test_cliente_confirma_su_pedido(client, auth_headers, monkeypatch):
    pedido = build_pedido()
    stub_pedido_existente(monkeypatch, pedido)
    actualizar = stub(monkeypatch, PEDIDO_REPO, "update", return_value=pedido)

    response = client.patch(
        f"{BASE}{pedido.id_pedido}", json={"estado_pedido": "Confirmado"}, headers=auth_headers(["CLIENTE"])
    )

    assert response.status_code == 200
    assert actualizar.await_args.args[1].estado_pedido == "Confirmado"


def test_cliente_no_puede_modificar_pedido_ajeno_403(client, auth_headers, monkeypatch):
    stub_pedido_existente(monkeypatch, build_pedido(id_usuario_cliente=uuid4()))

    response = client.patch(f"{BASE}{uuid4()}", json={"estado_pedido": "confirmado"}, headers=auth_headers(["CLIENTE"]))

    assert response.status_code == 403
    assert response.json() == {"message": "No puedes modificar un pedido que no es tuyo"}


def test_cliente_no_puede_asignar_otros_estados_403(client, auth_headers, monkeypatch):
    stub_pedido_existente(monkeypatch, build_pedido())

    response = client.patch(f"{BASE}{uuid4()}", json={"estado_pedido": "despachado"}, headers=auth_headers(["CLIENTE"]))

    assert response.status_code == 403
    assert response.json() == {"message": "Solo puedes confirmar tu pedido"}


def test_rol_sin_permisos_no_puede_actualizar_403(client, auth_headers, monkeypatch):
    stub_pedido_existente(monkeypatch, build_pedido())

    response = client.patch(f"{BASE}{uuid4()}", json={"total": 1}, headers=auth_headers(["OTRO"]))

    assert response.status_code == 403
    assert response.json() == {"message": "No tienes permisos para realizar esta acción"}


def test_eliminar_pedido_borra_primero_los_detalles(client, auth_headers, monkeypatch):
    pedido = build_pedido()
    stub_pedido_existente(monkeypatch, pedido)
    llamadas = []
    stub(monkeypatch, DETALLE_REPO, "delete_by_pedido", side_effect=lambda id: llamadas.append(("detalles", id)))
    stub(monkeypatch, PEDIDO_REPO, "delete", side_effect=lambda id: llamadas.append(("pedido", id)))

    response = client.delete(f"{BASE}{pedido.id_pedido}", headers=auth_headers(["ADMIN"]))

    assert response.status_code == 200
    assert llamadas == [("detalles", str(pedido.id_pedido)), ("pedido", str(pedido.id_pedido))]


def test_eliminar_pedido_sin_rol_admin_403(client, auth_headers):
    assert client.delete(f"{BASE}{uuid4()}", headers=auth_headers(["VENDEDOR"])).status_code == 403
