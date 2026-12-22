import pytest
from fastapi.testclient import TestClient

from src.app import app

FRONTEND_URL = "http://localhost:5173"


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_health_returns_ok(client):
    response = client.get("/health")

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/json"
    assert response.json() == {"status": "ok", "service": "microservice-commercial"}


def test_cors_allows_configured_frontend(client):
    response = client.get("/health", headers={"Origin": FRONTEND_URL})

    assert response.headers["access-control-allow-origin"] == FRONTEND_URL
    assert response.headers["access-control-allow-credentials"] == "true"


def test_cors_rejects_unknown_origin_on_preflight(client):
    response = client.options(
        "/health",
        headers={"Origin": "http://evil.example", "Access-Control-Request-Method": "GET"},
    )

    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers


def test_cors_preflight_for_configured_frontend(client):
    response = client.options(
        "/health",
        headers={"Origin": FRONTEND_URL, "Access-Control-Request-Method": "POST"},
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == FRONTEND_URL


def test_unknown_route_returns_404(client):
    assert client.get("/does-not-exist").status_code == 404


def test_health_rejects_unsupported_method(client):
    assert client.post("/health").status_code == 405
