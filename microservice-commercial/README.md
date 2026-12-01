# Microservice Commercial

Microservicio para gestión comercial de GLACIAL, desarrollado con FastAPI y Python.

## Características

- Gestión de proveedores
- Gestión de pedidos y detalles de pedido
- Perfiles de consumo de clientes
- Solicitudes de reabastecimiento
- Notificaciones de recompra
- Autenticación JWT con RS256
- Autorización basada en roles (ADMIN, BODEGUERO, VENDEDOR, CLIENTE)
- Documentación automática con Swagger UI

## Stack Tecnológico

- **Python 3.12**
- **FastAPI** - Framework web
- **Uvicorn** - Servidor ASGI
- **Pydantic** - Validación de datos
- **Supabase** - Base de datos
- **PyJWT** - Manejo de JWT
- **Cryptography** - Criptografía RSA

## Estructura del Proyecto

```
microservice-commercial/
├── src/
│   ├── app.py                  # Aplicación principal
│   ├── config/                 # Configuración
│   │   ├── config.py          # Configuración principal
│   │   ├── env.py             # Variables de entorno
│   │   └── supabase.py        # Cliente Supabase
│   ├── controllers/           # Controladores
│   ├── dtos/                  # Data Transfer Objects
│   ├── errors/                # Errores personalizados
│   ├── middlewares/           # Middlewares
│   │   ├── auth.py           # Autenticación JWT
│   │   ├── error_middleware.py
│   │   └── validate_middleware.py
│   ├── models/                # Modelos de datos
│   ├── repositories/          # Repositorios de datos
│   ├── routes/                # Rutas API
│   ├── services/              # Lógica de negocio
│   └── test/                  # Tests
├── Dockerfile
├── requirements.txt
└── .env.example
```

## Instalación

### Prerrequisitos

- Python 3.12+
- pip

### Pasos

1. Clonar el repositorio
2. Navegar al directorio del microservicio
3. Crear archivo `.env` basado en `.env.example`
4. Instalar dependencias

```bash
cd microservice-commercial
pip install -r requirements.txt
```

### Configuración de Variables de Entorno

Crear un archivo `.env` con las siguientes variables:

```env
PORT_COMMERCIAL=3003
PUBLIC_KEY=../shared-keys/shared-keys-public/public.pem
SUPABASE_KEY=tu_supabase_key
SUPABASE_URL_PUBLIC=https://tu-proyecto.supabase.co
SUPABASE_URL=https://tu-proyecto.supabase.co
URL_DOMAIN=http://localhost:5173
```

## Ejecución

### Desarrollo

```bash
python -m uvicorn src.app:app --reload
```

El servidor estará disponible en `http://localhost:3003`

### Producción

```bash
python -m uvicorn src.app:app --host 0.0.0.0 --port 3003
```

### Docker

```bash
docker build -t glacial:commercial .
docker run -p 3003:3003 --env-file .env glacial:commercial
```

## Documentación API

### Swagger UI

Documentación interactiva disponible en:
- `http://localhost:3003/docs` - Swagger UI
- `http://localhost:3003/redoc` - ReDoc
- `http://localhost:3003/openapi.json` - OpenAPI JSON

### Endpoints

#### Proveedores (`/api/proveedores`)
- `GET /api/proveedores` - Listar proveedores
- `GET /api/proveedores/{id}` - Obtener proveedor por ID
- `POST /api/proveedores` - Crear proveedor (ADMIN/BODEGUERO)
- `PATCH /api/proveedores/{id}` - Actualizar proveedor (ADMIN/BODEGUERO)
- `DELETE /api/proveedores/{id}` - Eliminar proveedor (ADMIN)

#### Pedidos (`/api/pedidos`)
- `GET /api/pedidos` - Listar pedidos
- `GET /api/pedidos/{id}` - Obtener pedido por ID
- `POST /api/pedidos` - Crear pedido
- `PATCH /api/pedidos/{id}` - Actualizar pedido (ADMIN/VENDEDOR)
- `DELETE /api/pedidos/{id}` - Eliminar pedido (ADMIN)

#### Perfiles de Consumo (`/api/perfiles-consumo`)
- `GET /api/perfiles-consumo` - Listar perfiles (ADMIN)
- `GET /api/perfiles-consumo/me` - Obtener mi perfil
- `GET /api/perfiles-consumo/{id}` - Obtener perfil por ID
- `POST /api/perfiles-consumo` - Crear perfil (ADMIN)
- `PATCH /api/perfiles-consumo/me` - Actualizar mi perfil
- `PATCH /api/perfiles-consumo/{id}` - Actualizar perfil (ADMIN)
- `DELETE /api/perfiles-consumo/{id}` - Eliminar perfil (ADMIN)

#### Solicitudes de Reabastecimiento (`/api/solicitudes-reabastecimiento`)
- `GET /api/solicitudes-reabastecimiento` - Listar solicitudes
- `GET /api/solicitudes-reabastecimiento/{id}` - Obtener solicitud por ID
- `POST /api/solicitudes-reabastecimiento` - Crear solicitud (ADMIN/BODEGUERO)
- `PATCH /api/solicitudes-reabastecimiento/{id}` - Actualizar solicitud (ADMIN/BODEGUERO)
- `DELETE /api/solicitudes-reabastecimiento/{id}` - Eliminar solicitud (ADMIN)

#### Notificaciones (`/api/notificaciones`)
- `GET /api/notificaciones` - Listar notificaciones
- `GET /api/notificaciones/{id}` - Obtener notificación por ID
- `POST /api/notificaciones` - Crear notificación (ADMIN)
- `PATCH /api/notificaciones/{id}` - Actualizar notificación (ADMIN)
- `DELETE /api/notificaciones/{id}` - Eliminar notificación (ADMIN)

## Autenticación

Todos los endpoints requieren un token JWT Bearer en el header `Authorization`.

El token debe obtenerse del microservicio de autenticación (`microservice-auth`).

```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "tu_usuario", "password": "tu_password"}'
```

## Roles

- **ADMIN**: Acceso completo a todos los endpoints
- **BODEGUERO**: Gestión de proveedores y solicitudes de reabastecimiento
- **VENDEDOR**: Gestión de pedidos
- **CLIENTE**: Solo puede ver y modificar sus propios datos

## Códigos de Estado HTTP

- `200` - Éxito
- `400` - Bad Request (datos inválidos)
- `401` - Unauthorized (token inválido o vencido)
- `403` - Forbidden (sin permisos)
- `404` - Not Found (recurso no encontrado)
- `409` - Conflict (registro duplicado)
- `422` - Unprocessable Entity (error de validación)
- `500` - Internal Server Error

## Testing

Se incluye una colección de Postman en `docs/Postman/GLACIAL.commercial.json` para probar todos los endpoints.

Importar la colección en Postman y configurar las variables de entorno:
- `commercial_url`: http://localhost:3003
- `auth_url`: http://localhost:3001
- `staff_username`: Usuario con rol de staff
- `staff_password`: Contraseña del usuario staff
- `client_username`: Usuario cliente
- `client_password`: Contraseña del cliente

## Docker

### Construir imagen

```bash
docker build -t glacial:commercial .
```

### Ejecutar contenedor

```bash
docker run -p 3003:3003 \
  --env-file .env \
  glacial:commercial
```

## Puerto Default

El microservicio utiliza el puerto **3003** por defecto para evitar conflictos con:
- microservice-auth: 3001
- microservice-inventory-kardex: 3002
