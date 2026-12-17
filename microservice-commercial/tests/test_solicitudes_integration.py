from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from src.models.common import Page
from src.models.solicitud import SolicitudReabastecimiento

REPO = "src.services.solicitud_service.solicitud_repository"
BASE = "/api/solicitudes-reabastecimiento/"


def build_solicitud(**overrides):
    data = {
        "id_solicitud": uuid4(), "id_alerta_stock": uuid4(), "id_usuario_bodeguero": uuid4(),
        "cantidad_solicitada": 5, "estado_solicitud": "ENVIADA", "fecha_envio": "2025-01-02T10:00:00Z",
    }
    data.update(overrides)
    return SolicitudReabastecimiento(**data)


def stub(monkeypatch, method, **kwargs):
    mock = AsyncMock(**kwargs)
    monkeypatch.setattr(f"{REPO}.{method}", mock)
    return mock


def valid_body():
    return {"id_alerta_stock": str(uuid4()), "id_usuario_bodeguero": str(uuid4()),
            "cantidad_solicitada": 5, "estado_solicitud": "ENVIADA"}


@pytest.mark.parametrize("roles", [["ADMIN"], ["BODEGUERO"]])
def test_staff_filtra_por_proveedor(client, auth_headers, monkeypatch, roles):
    listar = stub(monkeypatch, "list", return_value=Page(data=[], total=0, page=1, limit=20))

    response = client.get(f"{BASE}?id_proveedor=p1&estado=ENVIADA", headers=auth_headers(roles))

    assert response.status_code == 200
    listar.assert_awaited_once_with(page=1, limit=20, id_proveedor="p1", estado="ENVIADA")


def test_otros_roles_no_pueden_filtrar_por_proveedor(client, auth_headers, monkeypatch):
    listar = stub(monkeypatch, "list", return_value=Page(data=[], total=0, page=1, limit=20))

    client.get(f"{BASE}?id_proveedor=p1", headers=auth_headers(["VENDEDOR"]))

    listar.assert_awaited_once_with(page=1, limit=20, id_proveedor=None, estado=None)


def test_obtener_solicitud(client, auth_headers, monkeypatch):
    solicitud = build_solicitud()
    stub(monkeypatch, "get_by_id", return_value=solicitud)

    response = client.get(f"{BASE}{solicitud.id_solicitud}", headers=auth_headers())

    assert response.status_code == 200
    assert response.json()["estado_solicitud"] == "ENVIADA"


def test_obtener_solicitud_inexistente_404(client, auth_headers, monkeypatch):
    stub(monkeypatch, "get_by_id", return_value=None)

    response = client.get(f"{BASE}{uuid4()}", headers=auth_headers())

    assert response.status_code == 404
    assert response.json() == {"message": "Solicitud de reabastecimiento no encontrada"}


def test_crear_solicitud_como_bodeguero(client, auth_headers, monkeypatch):
    crear = stub(monkeypatch, "create", return_value=build_solicitud())

    response = client.post(BASE, json=valid_body(), headers=auth_headers(["BODEGUERO"]))

    assert response.status_code == 200
    assert crear.await_args.args[0].cantidad_solicitada == 5


def test_crear_solicitud_sin_rol_403(client, auth_headers):
    assert client.post(BASE, json=valid_body(), headers=auth_headers(["CLIENTE"])).status_code == 403


def test_crear_solicitud_con_cantidad_cero_422(client, auth_headers):
    body = {**valid_body(), "cantidad_solicitada": 0}

    assert client.post(BASE, json=body, headers=auth_headers(["ADMIN"])).status_code == 422


def test_actualizar_solicitud(client, auth_headers, monkeypatch):
    solicitud = build_solicitud()
    stub(monkeypatch, "get_by_id", return_value=solicitud)
    actualizar = stub(monkeypatch, "update", return_value=solicitud)

    response = client.patch(
        f"{BASE}{solicitud.id_solicitud}", json={"estado_solicitud": "CERRADA"},
        headers=auth_headers(["BODEGUERO"]),
    )

    assert response.status_code == 200
    assert actualizar.await_args.args[1].estado_solicitud == "CERRADA"


def test_actualizar_solicitud_inexistente_404(client, auth_headers, monkeypatch):
    stub(monkeypatch, "get_by_id", return_value=None)

    assert client.patch(f"{BASE}{uuid4()}", json={}, headers=auth_headers()).status_code == 404


def test_eliminar_solicitud_solo_admin(client, auth_headers, monkeypatch):
    solicitud = build_solicitud()
    stub(monkeypatch, "get_by_id", return_value=solicitud)
    borrar = stub(monkeypatch, "delete")

    assert client.delete(f"{BASE}{solicitud.id_solicitud}", headers=auth_headers(["BODEGUERO"])).status_code == 403
    borrar.assert_not_awaited()

    response = client.delete(f"{BASE}{solicitud.id_solicitud}", headers=auth_headers(["ADMIN"]))

    assert response.status_code == 200
    borrar.assert_awaited_once_with(str(solicitud.id_solicitud))
