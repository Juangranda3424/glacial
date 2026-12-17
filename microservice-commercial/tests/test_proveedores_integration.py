from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from src.models.common import Page
from src.models.proveedor import Proveedor

REPO = "src.services.proveedor_service.proveedor_repository"
BASE = "/api/proveedores/"


def build_proveedor(**overrides):
    data = {"id_proveedor": uuid4(), "id_persona": uuid4(), "ruc_proveedor": "20123456789"}
    data.update(overrides)
    return Proveedor(**data)


def stub(monkeypatch, method, **kwargs):
    mock = AsyncMock(**kwargs)
    monkeypatch.setattr(f"{REPO}.{method}", mock)
    return mock


def test_lista_para_admin_respeta_only_active(client, auth_headers, monkeypatch):
    listar = stub(monkeypatch, "list", return_value=Page(data=[{"x": 1}], total=1, page=1, limit=20))

    response = client.get(BASE, headers=auth_headers(["ADMIN"]))

    assert response.status_code == 200
    assert response.json() == {"data": [{"x": 1}], "total": 1, "page": 1, "limit": 20}
    listar.assert_awaited_once_with(page=1, limit=20, only_active=False)


def test_lista_para_cliente_fuerza_solo_activos(client, auth_headers, monkeypatch):
    listar = stub(monkeypatch, "list", return_value=Page(data=[], total=0, page=2, limit=5))

    response = client.get(f"{BASE}?page=2&limit=5", headers=auth_headers(["CLIENTE"]))

    assert response.status_code == 200
    listar.assert_awaited_once_with(page=2, limit=5, only_active=True)


def test_obtener_proveedor(client, auth_headers, monkeypatch):
    proveedor = build_proveedor()
    stub(monkeypatch, "get_by_id", return_value=proveedor)

    response = client.get(f"{BASE}{proveedor.id_proveedor}", headers=auth_headers(["CLIENTE"]))

    assert response.status_code == 200
    assert response.json()["ruc_proveedor"] == "20123456789"


def test_obtener_proveedor_inexistente_404(client, auth_headers, monkeypatch):
    stub(monkeypatch, "get_by_id", return_value=None)

    response = client.get(f"{BASE}{uuid4()}", headers=auth_headers())

    assert response.status_code == 404
    assert response.json() == {"message": "Proveedor no encontrado"}


def test_crear_proveedor_como_bodeguero(client, auth_headers, monkeypatch):
    proveedor = build_proveedor()
    stub(monkeypatch, "get_by_ruc", return_value=None)
    crear = stub(monkeypatch, "create", return_value=proveedor)

    response = client.post(
        BASE,
        json={"id_persona": str(proveedor.id_persona), "ruc_proveedor": "  20123456789 "},
        headers=auth_headers(["BODEGUERO"]),
    )

    assert response.status_code == 200
    assert response.json()["id_proveedor"] == str(proveedor.id_proveedor)
    assert crear.await_args.args[0].ruc_proveedor == "20123456789"


def test_crear_proveedor_con_ruc_duplicado_409(client, auth_headers, monkeypatch):
    stub(monkeypatch, "get_by_ruc", return_value=build_proveedor())
    crear = stub(monkeypatch, "create")

    response = client.post(
        BASE,
        json={"id_persona": str(uuid4()), "ruc_proveedor": "20123456789"},
        headers=auth_headers(["ADMIN"]),
    )

    assert response.status_code == 409
    assert response.json() == {"message": "Ya existe un proveedor con ese RUC"}
    crear.assert_not_awaited()


def test_crear_proveedor_sin_rol_403(client, auth_headers):
    response = client.post(
        BASE,
        json={"id_persona": str(uuid4()), "ruc_proveedor": "20123456789"},
        headers=auth_headers(["CLIENTE"]),
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "No tienes permisos para realizar esta acción"


@pytest.mark.parametrize("body", [
    {"id_persona": "no-uuid", "ruc_proveedor": "1"},
    {"id_persona": str(uuid4()), "ruc_proveedor": "   "},
    {"id_persona": str(uuid4())},
])
def test_crear_proveedor_con_datos_invalidos_422(client, auth_headers, body):
    response = client.post(BASE, json=body, headers=auth_headers(["ADMIN"]))

    assert response.status_code == 422
    assert response.json()["message"] == "Error de validación"


def test_actualizar_proveedor(client, auth_headers, monkeypatch):
    proveedor = build_proveedor()
    stub(monkeypatch, "get_by_id", return_value=proveedor)
    stub(monkeypatch, "get_by_ruc", return_value=None)
    actualizar = stub(monkeypatch, "update", return_value=proveedor)

    response = client.patch(
        f"{BASE}{proveedor.id_proveedor}",
        json={"ruc_proveedor": "20999999999"},
        headers=auth_headers(["ADMIN"]),
    )

    assert response.status_code == 200
    assert actualizar.await_args.args[1].ruc_proveedor == "20999999999"


def test_actualizar_proveedor_con_ruc_de_otro_409(client, auth_headers, monkeypatch):
    proveedor = build_proveedor()
    stub(monkeypatch, "get_by_id", return_value=proveedor)
    stub(monkeypatch, "get_by_ruc", return_value=build_proveedor())

    response = client.patch(
        f"{BASE}{proveedor.id_proveedor}",
        json={"ruc_proveedor": "20999999999"},
        headers=auth_headers(["ADMIN"]),
    )

    assert response.status_code == 409


def test_actualizar_proveedor_con_ruc_vacio_422(client, auth_headers):
    response = client.patch(
        f"{BASE}{uuid4()}",
        json={"ruc_proveedor": "   "},
        headers=auth_headers(["ADMIN"]),
    )

    assert response.status_code == 422
    assert response.json()["message"] == "Error de validación"


def test_actualizar_proveedor_inexistente_404(client, auth_headers, monkeypatch):
    stub(monkeypatch, "get_by_id", return_value=None)

    response = client.patch(f"{BASE}{uuid4()}", json={}, headers=auth_headers(["BODEGUERO"]))

    assert response.status_code == 404


def test_eliminar_proveedor(client, auth_headers, monkeypatch):
    proveedor = build_proveedor()
    stub(monkeypatch, "get_by_id", return_value=proveedor)
    borrar = stub(monkeypatch, "delete")

    response = client.delete(f"{BASE}{proveedor.id_proveedor}", headers=auth_headers(["BODEGUERO"]))

    assert response.status_code == 200
    borrar.assert_awaited_once_with(str(proveedor.id_proveedor))


def test_eliminar_proveedor_sin_rol_403(client, auth_headers):
    response = client.delete(f"{BASE}{uuid4()}", headers=auth_headers(["VENDEDOR"]))

    assert response.status_code == 403


def test_error_de_postgres_se_traduce_a_409(client, auth_headers, monkeypatch):
    class PgError(Exception):
        code = "23505"

    stub(monkeypatch, "get_by_ruc", return_value=None)
    stub(monkeypatch, "create", side_effect=PgError("duplicado"))

    response = client.post(
        BASE,
        json={"id_persona": str(uuid4()), "ruc_proveedor": "20123456789"},
        headers=auth_headers(["ADMIN"]),
    )

    assert response.status_code == 409
    assert response.json() == {"message": "Ya existe un registro con esos datos"}


def test_error_inesperado_responde_500(client, auth_headers, monkeypatch):
    stub(monkeypatch, "get_by_id", side_effect=RuntimeError("boom"))

    response = client.get(f"{BASE}{uuid4()}", headers=auth_headers())

    assert response.status_code == 500
    assert response.json() == {"message": "Error interno del servidor"}
