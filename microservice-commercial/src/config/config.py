import os
from dataclasses import dataclass
from pathlib import Path
from .env import BASE_DIR


def get_env(name: str, default: str = None) -> str:
    value = os.getenv(name, default)
    if not value:
        raise RuntimeError(f"La variable {name} no está configurada")
    return value


def load_public_key(value: str) -> str:
    """Acepta una ruta a un .pem o el PEM completo en la variable (con \\n escapados)"""
    if 'BEGIN PUBLIC KEY' in value:
        return value.replace('\\n', '\n')
    return Path(value).read_text()


@dataclass(frozen=True)
class JwtConfig:
    public_key: str


@dataclass(frozen=True)
class SupabaseConfig:
    url: str
    public_url: str
    key: str


@dataclass(frozen=True)
class Config:
    port: int
    frontend_url: str
    jwt: JwtConfig
    supabase: SupabaseConfig


public_key_value = os.getenv("PUBLIC_KEY", str(BASE_DIR / "shared-keys" / "shared-keys-public" / "public.pem"))

config = Config(
    port=int(os.getenv("PORT_COMMERCIAL", 3003)),
    frontend_url=get_env("URL_DOMAIN", "http://localhost:5173"),
    jwt=JwtConfig(
        public_key=load_public_key(public_key_value),
    ),
    supabase=SupabaseConfig(
        url=get_env("SUPABASE_URL"),
        public_url=get_env("SUPABASE_URL_PUBLIC"),
        key=get_env("SUPABASE_SECRET_KEY"),
    ),
)
