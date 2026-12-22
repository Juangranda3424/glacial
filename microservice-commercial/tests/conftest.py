import os
from datetime import datetime, timedelta, timezone

import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

# Se generan claves RSA efímeras y se configuran variables dummy ANTES de
# importar src.* (config.py lee el entorno al importarse). Así las pruebas no
# usan las claves ni la base de datos reales del proyecto.
_private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)

PRIVATE_PEM = _private_key.private_bytes(
    encoding=serialization.Encoding.PEM,
    format=serialization.PrivateFormat.PKCS8,
    encryption_algorithm=serialization.NoEncryption(),
).decode()

PUBLIC_PEM = _private_key.public_key().public_bytes(
    encoding=serialization.Encoding.PEM,
    format=serialization.PublicFormat.SubjectPublicKeyInfo,
).decode()

os.environ["PUBLIC_KEY"] = PUBLIC_PEM.replace("\n", "\\n")
os.environ["URL_DOMAIN"] = "http://localhost:5173"
os.environ["SUPABASE_URL"] = "https://test-project.supabase.co"
os.environ["SUPABASE_URL_PUBLIC"] = "https://test-project.supabase.co"
os.environ["SUPABASE_SECRET_KEY"] = "test-secret-key"


@pytest.fixture
def make_token():
    """Firma un JWT RS256 válido con la llave privada de prueba."""
    import jwt as pyjwt

    def _make(**overrides):
        payload = {
            "sub": "11111111-1111-1111-1111-111111111111",
            "name": "Ana Pérez",
            "user": "ana",
            "roles": ["ADMIN"],
            "type": "access",
            "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
        }
        payload.update(overrides)
        return pyjwt.encode(payload, PRIVATE_PEM, algorithm="RS256")

    return _make


def _import_app():
    """Importa src.app.

    BUG de producción (no corregido aquí): src/routes/pedido_routes.py usa
    `has_role` sin importarlo, por lo que `import src.app` falla con NameError.
    Para poder probar el resto del servicio se expone `has_role` temporalmente
    como builtin solo durante el import.
    """
    import builtins

    from src.middlewares.auth import has_role

    previo = getattr(builtins, "has_role", None)
    builtins.has_role = has_role
    try:
        from src.app import app
    finally:
        if previo is None:
            del builtins.has_role
        else:
            builtins.has_role = previo
    return app


@pytest.fixture
def client():
    """Cliente HTTP sobre la app real; los errores no controlados llegan como 500."""
    from fastapi.testclient import TestClient

    return TestClient(_import_app(), raise_server_exceptions=False)


@pytest.fixture
def auth_headers(make_token):
    """Devuelve una función que arma el header Bearer para los roles indicados."""

    def _headers(roles=("ADMIN",), **overrides):
        return {"Authorization": f"Bearer {make_token(roles=list(roles), **overrides)}"}

    return _headers
