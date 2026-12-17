from fastapi import Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError
from jwt import PyJWTError
from src.errors.http_error import HttpError


async def http_error_handler(request: Request, exc: HttpError):
    return JSONResponse(
        status_code=exc.status,
        content={"message": exc.message}
    )


async def validation_error_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"message": "Error de validación", "details": jsonable_encoder(exc.errors())}
    )


async def general_exception_handler(request: Request, exc: Exception):
    # Errores de JWT
    if isinstance(exc, PyJWTError):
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
