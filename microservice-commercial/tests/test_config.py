import pytest

from src.config.config import get_env, load_public_key


def test_get_env_devuelve_el_valor(monkeypatch):
    monkeypatch.setenv("GLACIAL_TEST_VAR", "valor")

    assert get_env("GLACIAL_TEST_VAR") == "valor"


def test_get_env_usa_el_default(monkeypatch):
    monkeypatch.delenv("GLACIAL_TEST_VAR", raising=False)

    assert get_env("GLACIAL_TEST_VAR", "por-defecto") == "por-defecto"


def test_get_env_falla_si_no_esta_configurada(monkeypatch):
    monkeypatch.delenv("GLACIAL_TEST_VAR", raising=False)

    with pytest.raises(RuntimeError, match="GLACIAL_TEST_VAR"):
        get_env("GLACIAL_TEST_VAR")


def test_load_public_key_desde_archivo(tmp_path):
    key = tmp_path / "public.pem"
    key.write_text("-----BEGIN PUBLIC KEY-----\nabc\n-----END PUBLIC KEY-----\n")

    assert "BEGIN PUBLIC KEY" in load_public_key(str(key))


def test_load_public_key_desde_variable_con_saltos_escapados():
    value = "-----BEGIN PUBLIC KEY-----\\nabc\\n-----END PUBLIC KEY-----"

    assert load_public_key(value) == "-----BEGIN PUBLIC KEY-----\nabc\n-----END PUBLIC KEY-----"


def test_config_usa_el_entorno_de_prueba():
    from src.config.config import config

    assert config.frontend_url == "http://localhost:5173"
    assert config.supabase.url == "https://test-project.supabase.co"
    assert "BEGIN PUBLIC KEY" in config.jwt.public_key
