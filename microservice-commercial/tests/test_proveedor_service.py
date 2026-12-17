from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from src.errors.http_error import HttpError
from src.models.common import Page
from src.models.proveedor import Proveedor, ProveedorCreate, ProveedorUpdate
from src.services.proveedor_service import proveedor_service

REPO = "src.services.proveedor_service.proveedor_repository"


def build_proveedor(**overrides):
    data = {
        "id_proveedor": uuid4(),
        "id_persona": uuid4(),
        "ruc_proveedor": "1790012345001",
    }
    data.update(overrides)
    return Proveedor(**data)


async def test_get_proveedor_404(monkeypatch):
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=None))

    with pytest.raises(HttpError) as error:
        await proveedor_service.get_proveedor(str(uuid4()))

    assert error.value.status == 404
    assert error.value.message == "Proveedor no encontrado"


async def test_get_proveedor_devuelve_el_registro(monkeypatch):
    proveedor = build_proveedor()
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=proveedor))

    assert await proveedor_service.get_proveedor(str(proveedor.id_proveedor)) is proveedor


async def test_list_proveedores_pasa_los_filtros(monkeypatch):
    page = Page(data=[], total=0, page=2, limit=5)
    list_mock = AsyncMock(return_value=page)
    monkeypatch.setattr(f"{REPO}.list", list_mock)

    result = await proveedor_service.list_proveedores(page=2, limit=5, only_active=True)

    assert result == page
    list_mock.assert_awaited_once_with(page=2, limit=5, only_active=True)


async def test_create_proveedor_rechaza_ruc_duplicado(monkeypatch):
    monkeypatch.setattr(f"{REPO}.get_by_ruc", AsyncMock(return_value=build_proveedor()))
    create_mock = AsyncMock()
    monkeypatch.setattr(f"{REPO}.create", create_mock)

    with pytest.raises(HttpError) as error:
        await proveedor_service.create_proveedor(
            ProveedorCreate(id_persona=uuid4(), ruc_proveedor="1790012345001")
        )

    assert error.value.status == 409
    create_mock.assert_not_awaited()


async def test_create_proveedor_ok(monkeypatch):
    nuevo = build_proveedor()
    monkeypatch.setattr(f"{REPO}.get_by_ruc", AsyncMock(return_value=None))
    monkeypatch.setattr(f"{REPO}.create", AsyncMock(return_value=nuevo))

    result = await proveedor_service.create_proveedor(
        ProveedorCreate(id_persona=nuevo.id_persona, ruc_proveedor=nuevo.ruc_proveedor)
    )

    assert result == nuevo


async def test_update_proveedor_404(monkeypatch):
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=None))

    with pytest.raises(HttpError) as error:
        await proveedor_service.update_proveedor(str(uuid4()), ProveedorUpdate(ruc_proveedor="123"))

    assert error.value.status == 404


async def test_update_proveedor_rechaza_ruc_de_otro_proveedor(monkeypatch):
    actual = build_proveedor()
    otro = build_proveedor()
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=actual))
    monkeypatch.setattr(f"{REPO}.get_by_ruc", AsyncMock(return_value=otro))
    update_mock = AsyncMock()
    monkeypatch.setattr(f"{REPO}.update", update_mock)

    with pytest.raises(HttpError) as error:
        await proveedor_service.update_proveedor(
            str(actual.id_proveedor), ProveedorUpdate(ruc_proveedor=otro.ruc_proveedor)
        )

    assert error.value.status == 409
    update_mock.assert_not_awaited()


async def test_update_proveedor_permite_conservar_su_ruc(monkeypatch):
    actual = build_proveedor()
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=actual))
    monkeypatch.setattr(f"{REPO}.get_by_ruc", AsyncMock(return_value=actual))
    update_mock = AsyncMock(return_value=actual)
    monkeypatch.setattr(f"{REPO}.update", update_mock)

    await proveedor_service.update_proveedor(
        str(actual.id_proveedor), ProveedorUpdate(ruc_proveedor=actual.ruc_proveedor)
    )

    update_mock.assert_awaited_once()


async def test_update_proveedor_sin_ruc_no_consulta_duplicados(monkeypatch):
    actual = build_proveedor()
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=actual))
    por_ruc = AsyncMock()
    monkeypatch.setattr(f"{REPO}.get_by_ruc", por_ruc)
    update_mock = AsyncMock(return_value=actual)
    monkeypatch.setattr(f"{REPO}.update", update_mock)

    await proveedor_service.update_proveedor(
        str(actual.id_proveedor), ProveedorUpdate(id_persona=uuid4())
    )

    por_ruc.assert_not_awaited()
    update_mock.assert_awaited_once()


async def test_delete_proveedor_404(monkeypatch):
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=None))
    delete_mock = AsyncMock()
    monkeypatch.setattr(f"{REPO}.delete", delete_mock)

    with pytest.raises(HttpError):
        await proveedor_service.delete_proveedor(str(uuid4()))

    delete_mock.assert_not_awaited()


async def test_delete_proveedor_ok(monkeypatch):
    proveedor = build_proveedor()
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=proveedor))
    delete_mock = AsyncMock()
    monkeypatch.setattr(f"{REPO}.delete", delete_mock)

    await proveedor_service.delete_proveedor(str(proveedor.id_proveedor))

    delete_mock.assert_awaited_once_with(str(proveedor.id_proveedor))
