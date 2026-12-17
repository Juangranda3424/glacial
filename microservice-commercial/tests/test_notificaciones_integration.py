from unittest.mock import AsyncMock
from uuid import uuid4

from src.models.common import Page
from src.models.notificacion import NotificacionRecompra

REPO = "src.services.notificacion_service.notificacion_repository"
BASE = "/api/notificaciones/"
SUB = "11111111-1111-1111-1111-111111111111"


def build_notificacion(**overrides):
    data = {
        "id_notificacion": uuid4(), "id_usuario": SUB, "tipo_destinatario": "CLIENTE",
        "mensaje": "Hola", "estado_envio": "PENDIENTE", "fecha_envio": "2025-01-02T10:00:00Z",
    }
    data.update(overrides)
    return NotificacionRecompra(**data)


def stub(monkeypatch, method, **kwargs):
    mock = AsyncMock(**kwargs)
    monkeypatch.setattr(f"{REPO}.{method}", mock)
    return mock


def test_admin_lista_filtrando_por_usuario(client, auth_headers, monkeypatch):
    listar = stub(monkeypatch, "list", return_value=Page(data=[], total=0, page=1, limit=20))

    response = client.get(f"{BASE}?id_usuario=otro", headers=auth_headers(["ADMIN"]))

    assert response.status_code == 200
    listar.assert_awaited_once_with(page=1, limit=20, id_usuario="otro")


def test_no_admin_solo_ve_sus_notificaciones(client, auth_headers, monkeypatch):
    listar = stub(monkeypatch, "list", return_value=Page(data=[], total=0, page=1, limit=20))

    client.get(f"{BASE}?id_usuario=otro", headers=auth_headers(["CLIENTE"]))

    listar.assert_awaited_once_with(page=1, limit=20, id_usuario=SUB)


def test_obtener_notificacion(client, auth_headers, monkeypatch):
    notificacion = build_notificacion()
    stub(monkeypatch, "get_by_id", return_value=notificacion)

    response = client.get(f"{BASE}{notificacion.id_notificacion}", headers=auth_headers(["CLIENTE"]))

    assert response.status_code == 200
    assert response.json()["mensaje"] == "Hola"


def test_obtener_notificacion_inexistente_404(client, auth_headers, monkeypatch):
    stub(monkeypatch, "get_by_id", return_value=None)

    response = client.get(f"{BASE}{uuid4()}", headers=auth_headers())

    assert response.status_code == 404
    assert response.json() == {"message": "Notificación no encontrada"}


def test_crear_notificacion_como_vendedor(client, auth_headers, monkeypatch):
    crear = stub(monkeypatch, "create", return_value=build_notificacion())

    response = client.post(
        BASE,
        json={"id_usuario": SUB, "tipo_destinatario": "CLIENTE", "mensaje": "Hola", "estado_envio": "PENDIENTE"},
        headers=auth_headers(["VENDEDOR"]),
    )

    assert response.status_code == 200
    assert crear.await_args.args[0].mensaje == "Hola"


def test_crear_notificacion_sin_rol_403(client, auth_headers):
    response = client.post(
        BASE,
        json={"id_usuario": SUB, "tipo_destinatario": "CLIENTE", "mensaje": "Hola", "estado_envio": "PENDIENTE"},
        headers=auth_headers(["CLIENTE"]),
    )

    assert response.status_code == 403


def test_crear_notificacion_con_mensaje_vacio_422(client, auth_headers):
    response = client.post(
        BASE,
        json={"id_usuario": SUB, "tipo_destinatario": "CLIENTE", "mensaje": "", "estado_envio": "PENDIENTE"},
        headers=auth_headers(["ADMIN"]),
    )

    assert response.status_code == 422


def test_dueno_marca_su_notificacion_como_leida(client, auth_headers, monkeypatch):
    notificacion = build_notificacion()
    stub(monkeypatch, "get_by_id", return_value=notificacion)
    actualizar = stub(monkeypatch, "update", return_value=notificacion)

    response = client.patch(
        f"{BASE}{notificacion.id_notificacion}",
        json={"estado_envio": "LEIDA", "mensaje": "cambio no permitido"},
        headers=auth_headers(["CLIENTE"]),
    )

    assert response.status_code == 200
    cambios = actualizar.await_args.args[1]
    assert cambios.estado_envio == "LEIDA"
    assert cambios.mensaje is None


def test_no_dueno_no_puede_modificar_403(client, auth_headers, monkeypatch):
    stub(monkeypatch, "get_by_id", return_value=build_notificacion(id_usuario=uuid4()))

    response = client.patch(f"{BASE}{uuid4()}", json={"estado_envio": "LEIDA"}, headers=auth_headers(["CLIENTE"]))

    assert response.status_code == 403
    assert response.json() == {"message": "No puedes modificar una notificación que no es tuya"}


def test_dueno_sin_estado_400(client, auth_headers, monkeypatch):
    stub(monkeypatch, "get_by_id", return_value=build_notificacion())

    response = client.patch(f"{BASE}{uuid4()}", json={"mensaje": "x"}, headers=auth_headers(["CLIENTE"]))

    assert response.status_code == 400
    assert response.json() == {"message": "Debes indicar el nuevo estado de envío"}


def test_admin_actualiza_cualquier_campo(client, auth_headers, monkeypatch):
    notificacion = build_notificacion(id_usuario=uuid4())
    stub(monkeypatch, "get_by_id", return_value=notificacion)
    actualizar = stub(monkeypatch, "update", return_value=notificacion)

    response = client.patch(
        f"{BASE}{notificacion.id_notificacion}", json={"mensaje": "nuevo"}, headers=auth_headers(["ADMIN"])
    )

    assert response.status_code == 200
    assert actualizar.await_args.args[1].mensaje == "nuevo"


def test_eliminar_notificacion_solo_admin(client, auth_headers, monkeypatch):
    notificacion = build_notificacion()
    stub(monkeypatch, "get_by_id", return_value=notificacion)
    borrar = stub(monkeypatch, "delete")

    assert client.delete(f"{BASE}{notificacion.id_notificacion}", headers=auth_headers(["VENDEDOR"])).status_code == 403

    response = client.delete(f"{BASE}{notificacion.id_notificacion}", headers=auth_headers(["ADMIN"]))

    assert response.status_code == 200
    borrar.assert_awaited_once_with(str(notificacion.id_notificacion))
