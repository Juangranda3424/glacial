from datetime import date
from unittest.mock import AsyncMock
from uuid import uuid4

from src.models.common import Page
from src.models.perfil_consumo import PerfilConsumo

REPO = "src.services.perfil_consumo_service.perfil_consumo_repository"
BASE = "/api/perfiles-consumo/"
SUB = "11111111-1111-1111-1111-111111111111"


def build_perfil(**overrides):
    data = {"id_perfil": uuid4(), "id_usuario": uuid4(), "consumo_semanal_ce": 4,
            "fecha_ultima_compra": date(2025, 1, 2)}
    data.update(overrides)
    return PerfilConsumo(**data)


def stub(monkeypatch, method, **kwargs):
    mock = AsyncMock(**kwargs)
    monkeypatch.setattr(f"{REPO}.{method}", mock)
    return mock


def test_listar_perfiles(client, auth_headers, monkeypatch):
    listar = stub(monkeypatch, "list", return_value=Page(data=[], total=0, page=3, limit=10))

    response = client.get(f"{BASE}?page=3&limit=10", headers=auth_headers())

    assert response.status_code == 200
    assert response.json()["page"] == 3
    listar.assert_awaited_once_with(page=3, limit=10)


def test_mi_perfil_busca_por_el_sub_del_token(client, auth_headers, monkeypatch):
    perfil = build_perfil()
    buscar = stub(monkeypatch, "get_by_usuario", return_value=perfil)

    response = client.get(f"{BASE}me", headers=auth_headers(["CLIENTE"]))

    assert response.status_code == 200
    assert response.json()["id_perfil"] == str(perfil.id_perfil)
    assert response.json()["fecha_ultima_compra"] == "2025-01-02"
    buscar.assert_awaited_once_with(SUB)


def test_mi_perfil_inexistente_404(client, auth_headers, monkeypatch):
    stub(monkeypatch, "get_by_usuario", return_value=None)

    response = client.get(f"{BASE}me", headers=auth_headers(["CLIENTE"]))

    assert response.status_code == 404
    assert response.json() == {"message": "Perfil de consumo no encontrado para este usuario"}


def test_obtener_perfil_por_id(client, auth_headers, monkeypatch):
    perfil = build_perfil()
    stub(monkeypatch, "get_by_id", return_value=perfil)

    response = client.get(f"{BASE}{perfil.id_perfil}", headers=auth_headers())

    assert response.status_code == 200
    assert response.json()["consumo_semanal_ce"] == 4


def test_obtener_perfil_inexistente_404(client, auth_headers, monkeypatch):
    stub(monkeypatch, "get_by_id", return_value=None)

    response = client.get(f"{BASE}{uuid4()}", headers=auth_headers())

    assert response.status_code == 404
    assert response.json() == {"message": "Perfil de consumo no encontrado"}


def test_crear_perfil_como_admin(client, auth_headers, monkeypatch):
    perfil = build_perfil()
    stub(monkeypatch, "get_by_usuario", return_value=None)
    crear = stub(monkeypatch, "create", return_value=perfil)

    response = client.post(
        BASE, json={"id_usuario": str(perfil.id_usuario), "consumo_semanal_ce": 4},
        headers=auth_headers(["ADMIN"]),
    )

    assert response.status_code == 200
    assert crear.await_args.args[0].consumo_semanal_ce == 4


def test_crear_perfil_duplicado_409(client, auth_headers, monkeypatch):
    stub(monkeypatch, "get_by_usuario", return_value=build_perfil())

    response = client.post(BASE, json={"id_usuario": str(uuid4())}, headers=auth_headers(["ADMIN"]))

    assert response.status_code == 409
    assert response.json() == {"message": "Ya existe un perfil de consumo para este usuario"}


def test_crear_perfil_sin_rol_admin_403(client, auth_headers):
    response = client.post(BASE, json={"id_usuario": str(uuid4())}, headers=auth_headers(["CLIENTE"]))

    assert response.status_code == 403


def test_crear_perfil_con_consumo_negativo_422(client, auth_headers):
    response = client.post(
        BASE, json={"id_usuario": str(uuid4()), "consumo_semanal_ce": -1},
        headers=auth_headers(["ADMIN"]),
    )

    assert response.status_code == 422


def test_actualizar_mi_perfil(client, auth_headers, monkeypatch):
    perfil = build_perfil()
    stub(monkeypatch, "get_by_usuario", return_value=perfil)
    actualizar = stub(monkeypatch, "update_by_usuario", return_value=perfil)

    response = client.patch(f"{BASE}me", json={"consumo_semanal_ce": 9}, headers=auth_headers(["CLIENTE"]))

    assert response.status_code == 200
    usuario, cambios = actualizar.await_args.args
    assert usuario == SUB
    assert cambios.consumo_semanal_ce == 9


def test_actualizar_mi_perfil_inexistente_404(client, auth_headers, monkeypatch):
    stub(monkeypatch, "get_by_usuario", return_value=None)

    response = client.patch(f"{BASE}me", json={"consumo_semanal_ce": 9}, headers=auth_headers(["CLIENTE"]))

    assert response.status_code == 404


def test_actualizar_perfil_por_id_como_admin(client, auth_headers, monkeypatch):
    perfil = build_perfil()
    stub(monkeypatch, "get_by_id", return_value=perfil)
    actualizar = stub(monkeypatch, "update", return_value=perfil)

    response = client.patch(
        f"{BASE}{perfil.id_perfil}", json={"frecuencia_dias_fc": 1.5}, headers=auth_headers(["ADMIN"])
    )

    assert response.status_code == 200
    assert actualizar.await_args.args[1].frecuencia_dias_fc == 1.5


def test_actualizar_perfil_por_id_sin_rol_403(client, auth_headers):
    response = client.patch(f"{BASE}{uuid4()}", json={}, headers=auth_headers(["CLIENTE"]))

    assert response.status_code == 403


def test_eliminar_perfil_como_admin(client, auth_headers, monkeypatch):
    perfil = build_perfil()
    stub(monkeypatch, "get_by_id", return_value=perfil)
    borrar = stub(monkeypatch, "delete")

    response = client.delete(f"{BASE}{perfil.id_perfil}", headers=auth_headers(["ADMIN"]))

    assert response.status_code == 200
    borrar.assert_awaited_once_with(str(perfil.id_perfil))


def test_eliminar_perfil_sin_rol_403(client, auth_headers):
    assert client.delete(f"{BASE}{uuid4()}", headers=auth_headers(["VENDEDOR"])).status_code == 403
