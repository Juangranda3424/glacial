import pytest
from fastapi import HTTPException

from src.middlewares.validate_middleware import validate
from src.models.proveedor import ProveedorCreate


@validate(ProveedorCreate)
async def handler(_self, data):
    return data


async def test_convierte_el_dict_en_el_modelo_pydantic():
    result = await handler(
        "self",
        {
            "id_persona": "11111111-1111-1111-1111-111111111111",
            "ruc_proveedor": "1790012345001",
        },
    )

    assert isinstance(result, ProveedorCreate)
    assert result.ruc_proveedor == "1790012345001"


async def test_responde_422_si_el_dict_no_cumple_el_modelo():
    with pytest.raises(HTTPException) as error:
        await handler("self", {"ruc_proveedor": "1790012345001"})

    assert error.value.status_code == 422


async def test_ignora_el_primer_argumento():
    @validate(ProveedorCreate)
    async def sin_self(data):
        return data

    original = {"cualquier": "cosa"}

    assert await sin_self(original) is original
