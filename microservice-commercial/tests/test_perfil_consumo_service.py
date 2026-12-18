from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from src.errors.http_error import HttpError
from src.models.common import Page
from src.models.perfil_consumo import PerfilConsumo, PerfilConsumoCreate, PerfilConsumoUpdate
from src.services.perfil_consumo_service import perfil_consumo_service

REPO = "src.services.perfil_consumo_service.perfil_consumo_repository"


def build_perfil(**overrides):
    data = {"id_perfil": uuid4(), "id_usuario": uuid4()}
    data.update(overrides)
    return PerfilConsumo(**data)


async def test_get_perfil_404(monkeypatch):
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=None))

    with pytest.raises(HttpError) as error:
        await perfil_consumo_service.get_perfil(str(uuid4()))

    assert error.value.status == 404
    assert "Perfil de consumo no encontrado" in error.value.message


async def test_get_perfil_by_usuario_404(monkeypatch):
    monkeypatch.setattr(f"{REPO}.get_by_usuario", AsyncMock(return_value=None))

    with pytest.raises(HttpError) as error:
        await perfil_consumo_service.get_perfil_by_usuario(str(uuid4()))

    assert error.value.status == 404


async def test_get_perfil_ok(monkeypatch):
    perfil = build_perfil()
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=perfil))

    assert await perfil_consumo_service.get_perfil(str(perfil.id_perfil)) == perfil


async def test_get_perfil_by_usuario_ok(monkeypatch):
    perfil = build_perfil()
    get_mock = AsyncMock(return_value=perfil)
    monkeypatch.setattr(f"{REPO}.get_by_usuario", get_mock)

    assert await perfil_consumo_service.get_perfil_by_usuario(perfil.id_usuario) == perfil
    get_mock.assert_awaited_once_with(str(perfil.id_usuario))


async def test_list_perfiles_pasa_paginacion(monkeypatch):
    page = Page(data=[], total=0, page=1, limit=10)
    list_mock = AsyncMock(return_value=page)
    monkeypatch.setattr(f"{REPO}.list", list_mock)

    await perfil_consumo_service.list_perfiles(page=1, limit=10)

    list_mock.assert_awaited_once_with(page=1, limit=10)


async def test_create_perfil_rechaza_duplicado_por_usuario(monkeypatch):
    perfil = build_perfil()
    monkeypatch.setattr(f"{REPO}.get_by_usuario", AsyncMock(return_value=perfil))
    create_mock = AsyncMock()
    monkeypatch.setattr(f"{REPO}.create", create_mock)

    with pytest.raises(HttpError) as error:
        await perfil_consumo_service.create_perfil(
            PerfilConsumoCreate(id_usuario=perfil.id_usuario)
        )

    assert error.value.status == 409
    create_mock.assert_not_awaited()


async def test_create_perfil_ok(monkeypatch):
    perfil = build_perfil()
    monkeypatch.setattr(f"{REPO}.get_by_usuario", AsyncMock(return_value=None))
    monkeypatch.setattr(f"{REPO}.create", AsyncMock(return_value=perfil))

    result = await perfil_consumo_service.create_perfil(
        PerfilConsumoCreate(id_usuario=perfil.id_usuario)
    )

    assert result == perfil


async def test_update_perfil_404(monkeypatch):
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=None))

    with pytest.raises(HttpError):
        await perfil_consumo_service.update_perfil(
            str(uuid4()), PerfilConsumoUpdate(consumo_semanal_ce=3)
        )


async def test_update_perfil_ok(monkeypatch):
    perfil = build_perfil()
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=perfil))
    update_mock = AsyncMock(return_value=perfil)
    monkeypatch.setattr(f"{REPO}.update", update_mock)
    cambios = PerfilConsumoUpdate(consumo_semanal_ce=3)

    await perfil_consumo_service.update_perfil(str(perfil.id_perfil), cambios)

    update_mock.assert_awaited_once_with(str(perfil.id_perfil), cambios)


async def test_update_perfil_por_usuario_404(monkeypatch):
    monkeypatch.setattr(f"{REPO}.get_by_usuario", AsyncMock(return_value=None))

    with pytest.raises(HttpError):
        await perfil_consumo_service.update_perfil_by_usuario(
            str(uuid4()), PerfilConsumoUpdate(consumo_semanal_ce=1)
        )


async def test_update_perfil_por_usuario_ok(monkeypatch):
    perfil = build_perfil()
    monkeypatch.setattr(f"{REPO}.get_by_usuario", AsyncMock(return_value=perfil))
    update_mock = AsyncMock(return_value=perfil)
    monkeypatch.setattr(f"{REPO}.update_by_usuario", update_mock)
    cambios = PerfilConsumoUpdate(consumo_semanal_ce=2)

    await perfil_consumo_service.update_perfil_by_usuario(str(perfil.id_usuario), cambios)

    update_mock.assert_awaited_once_with(str(perfil.id_usuario), cambios)


async def test_delete_perfil_404(monkeypatch):
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=None))
    delete_mock = AsyncMock()
    monkeypatch.setattr(f"{REPO}.delete", delete_mock)

    with pytest.raises(HttpError):
        await perfil_consumo_service.delete_perfil(str(uuid4()))

    delete_mock.assert_not_awaited()


async def test_delete_perfil_ok(monkeypatch):
    perfil = build_perfil()
    monkeypatch.setattr(f"{REPO}.get_by_id", AsyncMock(return_value=perfil))
    delete_mock = AsyncMock()
    monkeypatch.setattr(f"{REPO}.delete", delete_mock)

    await perfil_consumo_service.delete_perfil(str(perfil.id_perfil))

    delete_mock.assert_awaited_once_with(str(perfil.id_perfil))
