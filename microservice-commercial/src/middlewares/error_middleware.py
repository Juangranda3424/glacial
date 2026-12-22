from fastapi import Request, status
from fastapi.exceptions import HTTPException, RequestValidationError
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from jwt import PyJWTError
from src.errors.http_error import HttpError
from src.middlewares.audit import log_access_denied


def _audit_context(request: Request):
    if request is None:
        return {"method": None, "path": None, "ip": None}
    ip = request.client.host if request.client else None
    return {
        "method": request.method,
        "path": request.url.path,
        "ip": ip,
    }


async def http_error_handler(request: Request, exc: HttpError):
    if exc.status in (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN):
        log_access_denied(exc.status, exc.message, **_audit_context(request))
    return JSONResponse(
        status_code=exc.status,
        content={"message": exc.message}
    )


async def http_exception_handler(request: Request, exc: HTTPException):
    if exc.status_code in (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN):
        log_access_denied(exc.status_code, str(exc.detail), **_audit_context(request))
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
        headers=getattr(exc, "headers", None),
    )


async def validation_error_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"message": "Error de validación", "details": jsonable_encoder(exc.errors())}
    )


async def general_exception_handler(request: Request, exc: Exception):
    # Errores de JWT
    if isinstance(exc, PyJWTError):
        log_access_denied(
            status.HTTP_401_UNAUTHORIZED,
            "Token inválido o vencido",
            **_audit_context(request),
        )
        return JSONResponse(
            status_code=status.HTTP_401_UNAUTHORIZED,
            content={"message": "Token inválido o vencido"}
        )

    # Errores de PostgreSQL / Supabase
    if hasattr(exc, 'code'):
        if exc.code == '23505':
            return JSONResponse(
                status_code=status.HTTP_409_CONFLICT,
                content={"message": "Ya existe un registro con esos datos"}
            )
        if exc.code == '23503' or exc.code == '22P02' or exc.code == '22023' or exc.code == '23514':
            return JSONResponse(
                status_code=status.HTTP_400_BAD_REQUEST,
                content={"message": "Referencia, identificador o valor inválido"}
            )

    # Errores de tipo parseo (JSON mal formado)
    if hasattr(exc, 'type') and exc.type == 'entity.parse.failed':
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={"message": "JSON mal formado"}
        )

    # Log del error para debugging
    import logging
    logging.error(exc, exc_info=True)

    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"message": "Error interno del servidor"}
    )
