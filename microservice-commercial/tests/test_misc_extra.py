from types import SimpleNamespace
from unittest.mock import AsyncMock

from fastapi.exceptions import HTTPException

import src.controllers.notificacion_controller as notif_controller
import src.controllers.perfil_consumo_controller as perfil_controller
import src.middlewares.error_middleware as error_middleware
import src.routes.notificacion_routes as notif_routes
import src.routes.perfil_consumo_routes as perfil_routes


async def test_http_exception_403_registra_intento(monkeypatch):
    audit = SimpleNamespace(logging=[])
    monkeypatch.setattr(
        error_middleware,
        "log_access_denied",
        lambda status, message, **context: audit.logging.append((status, message, context)),
    )
    request = SimpleNamespace(
        method="DELETE",
        url=SimpleNamespace(path="/api/pedidos/1"),
        client=SimpleNamespace(host="127.0.0.1"),
    )

    response = await error_middleware.http_exception_handler(request, HTTPException(403, "Prohibido"))

    assert response.status_code == 403
    assert audit.logging[0][0] == 403
    assert audit.logging[0][2] == {"method": "DELETE", "path": "/api/pedidos/1", "ip": "127.0.0.1"}


async def test_http_exception_404_no_registra_intento(monkeypatch):
    audit = SimpleNamespace(logging=[])
    monkeypatch.setattr(
        error_middleware,
        "log_access_denied",
        lambda *a, **k: audit.logging.append((a, k)),
    )
    request = SimpleNamespace(
        method="GET",
        url=SimpleNamespace(path="/api/no-encontrado"),
        client=SimpleNamespace(host="127.0.0.1"),
    )

    response = await error_middleware.http_exception_handler(request, HTTPException(404, "No encontrado"))

    assert response.status_code == 404
    assert audit.logging == []


async def test_http_exception_403_sin_cliente(monkeypatch):
    audit = SimpleNamespace(logging=[])
    monkeypatch.setattr(
        error_middleware,
        "log_access_denied",
        lambda status, message, **context: audit.logging.append(context),
    )
    request = SimpleNamespace(
        method="GET",
        url=SimpleNamespace(path="/api/privado"),
        client=None,
    )

    await error_middleware.http_exception_handler(request, HTTPException(401, "No autorizado"))

    assert audit.logging[0]["ip"] is None


async def test_controlador_enviar_recordatorios(monkeypatch):
    service = AsyncMock(return_value={"enviados": 2})
    monkeypatch.setattr(notif_controller.recordatorio_service, "enviar_recordatorios", service)

    assert await notif_controller.enviar_recordatorios() == {"enviados": 2}
    service.assert_awaited_once()


async def test_controlador_generar_sugerencias(monkeypatch):
    service = AsyncMock(return_value={"sugerencias_generadas": 3})
    monkeypatch.setattr(perfil_controller.perfil_consumo_service, "generar_sugerencias_semanales", service)

    assert await perfil_controller.generar_sugerencias() == {"sugerencias_generadas": 3}
    service.assert_awaited_once()


async def test_ruta_enviar_recordatorios_manual(monkeypatch):
    controller = AsyncMock(return_value={"enviados": 1})
    monkeypatch.setattr(notif_routes, "enviar_recordatorios", controller)

    assert await notif_routes.enviar_recordatorios_manual() == {"enviados": 1}
    controller.assert_awaited_once()


async def test_ruta_generar_sugerencias_semanales(monkeypatch):
    controller = AsyncMock(return_value={"sugerencias_generadas": 4})
    monkeypatch.setattr(perfil_routes, "generar_sugerencias", controller)

    assert await perfil_routes.generar_sugerencias_semanales() == {"sugerencias_generadas": 4}
    controller.assert_awaited_once()
