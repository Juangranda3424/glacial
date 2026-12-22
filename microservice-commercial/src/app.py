import asyncio
from contextlib import asynccontextmanager
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from fastapi import FastAPI
from fastapi.exceptions import HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError

from src.config.config import config
from src.routes.proveedor_routes import router as proveedor_routes
from src.routes.perfil_consumo_routes import router as perfil_consumo_routes
from src.routes.notificacion_routes import router as notificacion_routes
from src.routes.solicitud_routes import router as solicitud_routes
from src.routes.pedido_routes import router as pedido_routes
from src.routes.abc_rotation_routes import router as abc_rotation_routes
from src.middlewares.error_middleware import (
    http_error_handler,
    http_exception_handler,
    validation_error_handler,
    general_exception_handler,
)
from src.middlewares.rate_limit_middleware import RateLimitMiddleware
from src.errors.http_error import HttpError
from src.jobs.recompra_scheduler import (
    weekly_recompra_scheduler,
    daily_recordatorio_scheduler,
)
from src.jobs.abc_scheduler import weekly_abc_scheduler


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
        response.headers["Content-Security-Policy"] = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:;"
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains; preload"
        return response


@asynccontextmanager
async def lifespan(app: FastAPI):
    tareas = [
        asyncio.create_task(weekly_recompra_scheduler()),
        asyncio.create_task(daily_recordatorio_scheduler()),
        asyncio.create_task(weekly_abc_scheduler()),
    ]
    yield
    for tarea in tareas:
        tarea.cancel()

app = FastAPI(
    lifespan=lifespan,
    title="GLACIAL - Microservice Commercial",
    description="""
    Microservicio para gestión comercial de GLACIAL.

    ## Características
    - Gestión de proveedores
    - Gestión de pedidos y detalles
    - Perfiles de consumo de clientes
    - Solicitudes de reabastecimiento
    - Notificaciones de recompra

    ## Autenticación
    Todos los endpoints requieren token JWT Bearer (obtenido desde microservice-auth).
    Algunos endpoints requieren roles específicos (ADMIN, BODEGUERO, VENDEDOR, CLIENTE).

    ## Códigos de estado HTTP
    - `200` - Éxito
    - `400` - Bad Request (datos inválidos)
    - `401` - Unauthorized (token inválido o vencido)
    - `403` - Forbidden (sin permisos)
    - `404` - Not Found (recurso no encontrado)
    - `409` - Conflict (registro duplicado)
    - `422` - Unprocessable Entity (error de validación)
    - `500` - Internal Server Error
    """,
    version="1.0.0",
    contact={
        "name": "GLACIAL Team",
    },
    license_info={
        "name": "MIT",
    },
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json"
)

app.add_middleware(RateLimitMiddleware)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[config.frontend_url],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Error handlers
app.add_exception_handler(HttpError, http_error_handler)
app.add_exception_handler(HTTPException, http_exception_handler)
app.add_exception_handler(RequestValidationError, validation_error_handler)
app.add_exception_handler(Exception, general_exception_handler)

# Include routes
app.include_router(proveedor_routes)
app.include_router(perfil_consumo_routes)
app.include_router(notificacion_routes)
app.include_router(solicitud_routes)
app.include_router(pedido_routes)
app.include_router(abc_rotation_routes)

@app.get(
    "/health",
    summary="Health check",
    description="Verifica que el microservicio esté funcionando correctamente",
    tags=["Health"]
)
def health():
    return {"status": "ok", "service": "microservice-commercial"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("src.app:app", host="127.0.0.1", port=config.port, reload=True)