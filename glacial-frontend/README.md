# GLACIAL Frontend

Interfaz web del sistema de heladería GLACIAL. Conserva el diseño y la experiencia del
proyecto original, pero consume los tres microservicios del repositorio:

| Microservicio | Puerto por defecto | Prefijos de API |
| --- | --- | --- |
| `microservice-auth` | 3001 | `/api/auth`, `/api/users`, `/api/roles`, `/api/personas` |
| `microservice-inventory-kardex` | 3002 | `/api/products`, `/api/categories`, `/api/movements`, `/api/kardex` |
| `microservice-commercial` | 3003 | `/api/pedidos`, `/api/proveedores`, `/api/perfiles-consumo`, `/api/solicitudes-reabastecimiento`, `/api/notificaciones` |

## Requisitos

- Node.js 22 o superior (el CI usa 22).
- pnpm 11 (`npm install -g pnpm`).

## Instalación

```bash
pnpm install
cp .env.example .env
```

El archivo `.env` solo es necesario si los servicios no corren en los puertos por defecto.
En desarrollo, las rutas se resuelven con el proxy de Vite, de modo que el navegador habla
con un único origen y la cookie `httpOnly` de refresh funciona sin configurar CORS.

## Scripts

| Comando | Descripción |
| --- | --- |
| `pnpm dev` | Servidor de desarrollo en `http://localhost:5173`. |
| `pnpm build` | Verificación de tipos con `vue-tsc` y build de producción. |
| `pnpm preview` | Sirve el build de producción (mantiene el proxy en `http://localhost:4173`). |
| `pnpm typecheck` | Solo verificación de tipos. |

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `VITE_AUTH_PROXY_TARGET` | Destino del proxy de desarrollo para auth (por defecto `http://localhost:3001`). |
| `VITE_INVENTORY_PROXY_TARGET` | Destino del proxy para inventario/kardex (`http://localhost:3002`). |
| `VITE_COMMERCIAL_PROXY_TARGET` | Destino del proxy para comercial (`http://localhost:3003`). |
| `VITE_AUTH_API_URL` | Opcional. URL base del servicio de auth; vacío significa mismo origen. |
| `VITE_INVENTORY_API_URL` | Opcional. URL base del servicio de inventario. |
| `VITE_COMMERCIAL_API_URL` | Opcional. URL base del servicio comercial. |

## Autenticación

- El login envía `username` (el correo) y contraseña a `POST /api/auth/login`.
- El **access token** se guarda solo en memoria y se envía como `Authorization: Bearer`.
- El **refresh token** vive en una cookie `httpOnly` (`path: /api/auth`). Al recargar, el
  cliente llama a `POST /api/auth/refresh` y, si es válido, recupera el perfil con
  `GET /api/users/me`.
- El rol se resuelve con los roles activos del usuario: `ADMIN → gerente`,
  `BODEGUERO → bodeguero`, `VENDEDOR → vendedor`, `CLIENTE → cliente`.

## Estructura

```
src/
  components/   Componentes compartidos (menú, tarjetas KPI, visor 3D)
  data/         Datos semilla usados como estado inicial
  lib/api.ts    Cliente HTTP, refresh y tipos de los microservicios
  stores/app.ts Estado de la aplicación y llamadas a la API
  views/        Vistas por rol y pantalla de acceso
```

## Comportamiento ante fallos

Las acciones se aplican primero en memoria (UI optimista) y luego se sincronizan con la API.
Si un servicio no responde, se conserva el estado local y se registra una advertencia en la
consola. La auditoría y la configuración global son locales: ningún microservicio expone un
endpoint para persistirlas.

Los accesos rápidos de la pantalla de login son solo atajos: requieren que el usuario demo
exista en la base de datos con la contraseña indicada.
