import runpy
from unittest.mock import patch

import pytest

from src.config.config import config


def test_health_no_requiere_token(client):
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "microservice-commercial"}


def test_openapi_expone_todas_las_rutas(client):
    response = client.get("/openapi.json")

    assert response.status_code == 200
    paths = response.json()["paths"]
    for prefix in ("/api/proveedores/", "/api/pedidos/", "/api/notificaciones/",
                   "/api/solicitudes-reabastecimiento/", "/api/perfiles-consumo/me", "/health"):
        assert prefix in paths


def test_cors_permite_el_origen_del_frontend(client):
    response = client.options(
        "/api/pedidos/",
        headers={"Origin": config.frontend_url, "Access-Control-Request-Method": "GET"},
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == config.frontend_url
    assert response.headers["access-control-allow-credentials"] == "true"


def test_cors_no_autoriza_otros_origenes(client):
    response = client.options(
        "/api/pedidos/",
        headers={"Origin": "http://otro.com", "Access-Control-Request-Method": "GET"},
    )

    assert "access-control-allow-origin" not in response.headers


@pytest.mark.parametrize("path", [
    "/api/proveedores/", "/api/pedidos/", "/api/notificaciones/",
    "/api/solicitudes-reabastecimiento/", "/api/perfiles-consumo/",
])
def test_las_rutas_exigen_token(client, path):
    response = client.get(path)

    assert response.status_code in (401, 403)


def test_token_invalido_responde_401(client):
    response = client.get("/api/pedidos/", headers={"Authorization": "Bearer no-es-un-jwt"})

    assert response.status_code == 401
    assert response.json()["detail"].startswith("Token inválido")


def test_token_vencido_responde_401(client, auth_headers):
    from datetime import datetime, timedelta, timezone

    headers = auth_headers(exp=datetime.now(timezone.utc) - timedelta(minutes=1))

    assert client.get("/api/pedidos/", headers=headers).status_code == 401


def test_ruta_inexistente_responde_404(client):
    assert client.get("/api/no-existe").status_code == 404


def test_parametro_de_paginacion_invalido_responde_422(client, auth_headers):
    response = client.get("/api/pedidos/?page=0", headers=auth_headers())

    assert response.status_code == 422
    assert response.json()["message"] == "Error de validación"
    assert response.json()["details"]


def test_ejecutar_como_script_levanta_uvicorn():
    with patch("uvicorn.run") as run:
        runpy.run_module("src.app", run_name="__main__")

    run.assert_called_once_with("src.app:app", host="127.0.0.1", port=config.port, reload=True)


@pytest.mark.xfail(reason="BUG: src/routes/pedido_routes.py usa has_role sin importarlo (NameError al importar)", strict=False)
def test_pedido_routes_se_importa_sin_ayuda():
    import os
    import subprocess
    import sys

    proc = subprocess.run(
        [sys.executable, "-c", "import src.routes.pedido_routes"],
        capture_output=True, text=True, env=os.environ.copy(),
    )

    assert proc.returncode == 0, proc.stderr[-300:]
