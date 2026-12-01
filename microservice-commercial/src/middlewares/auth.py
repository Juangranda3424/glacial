from fastapi import HTTPException, Security, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jwt import PyJWTError
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.backends import default_backend
from src.config.config import config

security = HTTPBearer()

try:
    PUBLIC_KEY = serialization.load_pem_public_key(
        config.jwt.public_key.encode(),
        backend=default_backend()
    )
except Exception as e:
    print(f"Error cargando clave pública: {e}")
    PUBLIC_KEY = None


class TokenPayload:
    def __init__(self, sub: str, user: str, roles: list):
        self.sub = sub
        self.user = user
        self.roles = roles


async def verify_token(credentials: HTTPAuthorizationCredentials = Security(security)) -> TokenPayload:
    if not PUBLIC_KEY:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Clave pública no configurada"
        )

    token = credentials.credentials

    try:
        from jwt import decode
        payload = decode(
            token,
            key=PUBLIC_KEY,
            algorithms=['RS256'],
            options={'verify_aud': False}
        )

        if not payload or 'sub' not in payload:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token inválido"
            )

        # Verificar que sea un access token
        if payload.get('type') != 'access':
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token inválido"
            )

        return TokenPayload(
            sub=payload['sub'],
            user=payload.get('user', ''),
            roles=payload.get('roles', [])
        )
    except PyJWTError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Token inválido: {str(e)}"
        )


def has_role(required_roles: list):
    async def role_checker(payload: TokenPayload = Security(verify_token)) -> TokenPayload:
        if not any(role in payload.roles for role in required_roles):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permisos para realizar esta acción"
            )
        return payload
    return role_checker


def is_staff(payload: TokenPayload) -> bool:
    return any(role in payload.roles for role in ['ADMIN', 'BODEGUERO', 'VENDEDOR'])
