import json
import logging

import jwt as pyjwt
import pytest
from fastapi.exceptions import RequestValidationError

from src.errors.http_error import HttpError
from src.middlewares.error_middleware import (
    general_exception_handler,
    http_error_handler,
    validation_error_handler,
)


def body(response):
    return json.loads(response.body)


async def test_http_error_respeta_status_y_mensaje():
    response = await http_error_handler(None, HttpError(404, "Proveedor no encontrado"))

    assert response.status_code == 404
    assert body(response) == {"message": "Proveedor no encontrado"}


async def test_validation_error_responde_422():
    exc = RequestValidationError(
        [{"loc": ("body", "ruc_proveedor"), "msg": "required", "type": "missing"}]
    )

    response = await validation_error_handler(None, exc)

    assert response.status_code == 422
    assert body(response)["message"] == "Error de validación"
    assert body(response)["details"]


async def test_error_jwt_se_convierte_en_401():
    response = await general_exception_handler(None, pyjwt.PyJWTError("firma inválida"))

    assert response.status_code == 401
    assert body(response) == {"message": "Token inválido o vencido"}


@pytest.mark.parametrize(
    "code,status",
    [
        ("23505", 409),
        ("23503", 400),
        ("22P02", 400),
        ("22023", 400),
        ("23514", 400),
    ],
)
async def test_errores_de_postgres_se_mapean(code, status):
    exc = Exception("db")
    exc.code = code

    response = await general_exception_handler(None, exc)

    assert response.status_code == status


async def test_error_postgres_con_codigo_desconocido_responde_500(monkeypatch):
    monkeypatch.setattr(logging, "error", lambda *args, **kwargs: None)
    exc = Exception("db")
    exc.code = "99999"

    response = await general_exception_handler(None, exc)

    assert response.status_code == 500
    assert body(response) == {"message": "Error interno del servidor"}


async def test_json_mal_formado_responde_400():
    exc = Exception("parse")
    exc.type = "entity.parse.failed"

    response = await general_exception_handler(None, exc)

    assert response.status_code == 400
    assert body(response) == {"message": "JSON mal formado"}


async def test_error_desconocido_responde_500(monkeypatch):
    monkeypatch.setattr(logging, "error", lambda *args, **kwargs: None)

    response = await general_exception_handler(None, RuntimeError("boom"))

    assert response.status_code == 500
    assert body(response) == {"message": "Error interno del servidor"}
