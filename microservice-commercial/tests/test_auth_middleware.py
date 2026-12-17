from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from src.middlewares.auth import has_role, is_staff, verify_token
from src.middlewares import auth as auth_module


def credentials(token):
    return SimpleNamespace(credentials=token, scheme="Bearer")


async def test_acepta_un_access_token_valido(make_token):
    payload = await verify_token(credentials(make_token(roles=["ADMIN", "VENDEDOR"])))

    assert payload.sub == "11111111-1111-1111-1111-111111111111"
    assert payload.user == "ana"
    assert payload.roles == ["ADMIN", "VENDEDOR"]


async def test_rechaza_un_refresh_token(make_token):
    with pytest.raises(HTTPException) as error:
        await verify_token(credentials(make_token(type="refresh")))

    assert error.value.status_code == 401
    assert error.value.detail == "Token inválido"


async def test_rechaza_un_token_sin_sub(make_token):
    with pytest.raises(HTTPException) as error:
        await verify_token(credentials(make_token(sub=None)))

    assert error.value.status_code == 401


async def test_rechaza_un_token_con_firma_invalida(make_token):
    token = make_token()

    with pytest.raises(HTTPException) as error:
        await verify_token(credentials(token[:-4] + "abcd"))

    assert error.value.status_code == 401
    assert "Token inválido" in error.value.detail


async def test_rechaza_cuando_no_hay_clave_publica(monkeypatch, make_token):
    monkeypatch.setattr(auth_module, "PUBLIC_KEY", None)

    with pytest.raises(HTTPException) as error:
        await verify_token(credentials(make_token()))

    assert error.value.status_code == 500


async def test_has_role_permite_roles_autorizados():
    role_checker = has_role(["ADMIN", "BODEGUERO"])

    payload = await role_checker(SimpleNamespace(roles=["BODEGUERO"]))

    assert payload.roles == ["BODEGUERO"]


async def test_has_role_bloquea_sin_permiso():
    role_checker = has_role(["ADMIN"])

    with pytest.raises(HTTPException) as error:
        await role_checker(SimpleNamespace(roles=["CLIENTE"]))

    assert error.value.status_code == 403


def test_is_staff_reconoce_roles_internos():
    assert is_staff(SimpleNamespace(roles=["ADMIN"])) is True
    assert is_staff(SimpleNamespace(roles=["BODEGUERO"])) is True
    assert is_staff(SimpleNamespace(roles=["VENDEDOR"])) is True
    assert is_staff(SimpleNamespace(roles=["CLIENTE"])) is False


async def test_rechaza_un_token_sin_claim_sub():
    import jwt as pyjwt
    from datetime import datetime, timedelta, timezone

    from tests.conftest import PRIVATE_PEM

    token = pyjwt.encode(
        {
            "user": "ana",
            "roles": ["ADMIN"],
            "type": "access",
            "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
        },
        PRIVATE_PEM,
        algorithm="RS256",
    )

    with pytest.raises(HTTPException) as error:
        await verify_token(credentials(token))

    assert error.value.status_code == 401
    assert error.value.detail == "Token inválido"


def test_modulo_auth_sin_clave_publica_valida(monkeypatch):
    import importlib

    from cryptography.hazmat.primitives import serialization

    from src.middlewares import auth as auth_module

    original = serialization.load_pem_public_key
    monkeypatch.setattr(
        serialization,
        "load_pem_public_key",
        lambda *args, **kwargs: (_ for _ in ()).throw(ValueError("clave invalida")),
    )
    importlib.reload(auth_module)

    assert auth_module.PUBLIC_KEY is None

    monkeypatch.setattr(serialization, "load_pem_public_key", original)
    importlib.reload(auth_module)
    assert auth_module.PUBLIC_KEY is not None
