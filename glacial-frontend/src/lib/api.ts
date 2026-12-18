/**
 * Cliente HTTP de los microservicios GLACIAL.
 *
 * En desarrollo las rutas se resuelven con el proxy de Vite (mismo origen),
 * que es lo que permite que el navegador envíe la cookie httpOnly de refresh.
 * En producción se recomienda publicar el frontend detrás del mismo dominio
 * y usar un reverse proxy con los mismos prefijos.
 */

const AUTH_BASE = import.meta.env.VITE_AUTH_API_URL ?? '';
const INVENTORY_BASE = import.meta.env.VITE_INVENTORY_API_URL ?? '';
const COMMERCIAL_BASE = import.meta.env.VITE_COMMERCIAL_API_URL ?? '';

export type ApiService = 'auth' | 'inventory' | 'commercial';

const BASE_URLS: Record<ApiService, string> = {
  auth: AUTH_BASE,
  inventory: INVENTORY_BASE,
  commercial: COMMERCIAL_BASE,
};

export class ApiError extends Error {
  readonly status: number;
  readonly details: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

let accessToken: string | null = null;
let refreshRequest: Promise<boolean> | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function clearAccessToken() {
  accessToken = null;
}

export type Query = Record<string, string | number | boolean | null | undefined>;

function withQuery(path: string, query?: Query): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined || value === '') continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

async function parseError(response: Response): Promise<ApiError> {
  let message = `Error ${response.status}`;
  let details: unknown;
  try {
    const body = (await response.json()) as {
      message?: unknown;
      detail?: unknown;
      errors?: unknown;
    };
    details = body;
    if (typeof body.message === 'string' && body.message.trim()) {
      message = body.message;
    } else if (typeof body.detail === 'string' && body.detail.trim()) {
      message = body.detail;
    } else if (Array.isArray(body.detail)) {
      const first = body.detail[0] as { msg?: string } | undefined;
      if (first?.msg) message = first.msg;
    }
  } catch {
    /* respuesta sin cuerpo JSON */
  }
  return new ApiError(response.status, message, details);
}

/**
 * Pide un access token nuevo usando la cookie httpOnly `refreshToken`.
 * Solo se ejecuta una petición a la vez.
 */
export function refreshSession(): Promise<boolean> {
  if (refreshRequest) return refreshRequest;

  refreshRequest = (async () => {
    try {
      const response = await fetch(`${AUTH_BASE}/api/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!response.ok) {
        accessToken = null;
        return false;
      }
      const data = (await response.json()) as { accessToken?: string };
      accessToken = data.accessToken ?? null;
      return Boolean(accessToken);
    } catch {
      accessToken = null;
      return false;
    } finally {
      refreshRequest = null;
    }
  })();

  return refreshRequest;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  query?: Query;
  auth?: boolean;
}

async function request<T>(
  service: ApiService,
  path: string,
  { method = 'GET', body, query, auth = true }: RequestOptions = {},
  allowRetry = true,
): Promise<T> {
  const url = `${BASE_URLS[service]}${withQuery(path, query)}`;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servicio. Verifica que esté en ejecución.');
  }

  if (response.status === 401 && allowRetry && auth) {
    const refreshed = await refreshSession();
    if (refreshed) return request<T>(service, path, { method, body, query, auth }, false);
  }

  if (!response.ok) throw await parseError(response);
  if (response.status === 204) return undefined as T;

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) return undefined as T;
  return (await response.json()) as T;
}

/* ------------------------------------------------------------------ */
/* Tipos de respuesta de los microservicios                            */
/* ------------------------------------------------------------------ */

export interface PageResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface TokenResponse {
  accessToken: string;
}

export interface PersonDto {
  id_persona: string;
  identificacion: string;
  nombres: string;
  apellidos: string;
  correo: string | null;
  telefono: string | null;
  direccion: string | null;
  estado: boolean;
}

export interface UserRoleDto {
  id_usuario_rol: string;
  id_usuario: string;
  id_rol: string;
  fecha_asignacion: string;
  estado: boolean;
  rol: { id_rol: string; nombre: string; estado: boolean };
}

export interface UserDto {
  id_usuario: string;
  id_persona: string;
  username: string;
  estado: boolean;
  fecha_creacion: string;
  persona: PersonDto;
  roles: Array<{ estado: boolean; rol: { id_rol: string; nombre: string; estado: boolean } }>;
}

export interface ProductDto {
  id_producto: string;
  id_categoria: string;
  codigo_sku: string;
  nombre: string;
  precio_unitario: number;
  stock_actual: number;
  punto_reorden: number;
  clasificacion_abc: 'A' | 'B' | 'C' | null;
  url_modelo_3d: string | null;
  estado: boolean;
  categoria?: { nombre: string } | null;
}

export type InventoryMovementType =
  | 'ENTRADA'
  | 'SALIDA'
  | 'AJUSTE_POSITIVO'
  | 'AJUSTE_NEGATIVO';

export interface MovementDto {
  id_movimiento: string;
  id_producto: string;
  id_usuario_bodeguero: string;
  tipo_movimiento: InventoryMovementType;
  cantidad: number;
  stock_resultante: number;
  observacion: string | null;
  fecha_movimiento: string;
  producto?: { codigo_sku: string; nombre: string } | null;
  bodeguero?: { username: string } | null;
}

export interface StockAlertDto {
  id_alerta_stock: string;
  id_producto: string;
  stock_detectado: number;
  estado_alerta: 'PENDIENTE' | 'RESUELTA';
  fecha_generacion: string;
  producto?: { codigo_sku: string; nombre: string; stock_actual: number; punto_reorden: number } | null;
}

export interface OrderDetailDto {
  id_detalle: string;
  id_pedido: string;
  id_producto: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
}

export interface OrderDto {
  id_pedido: string;
  id_usuario_cliente: string;
  id_usuario_vendedor: string | null;
  origen_pedido: string | null;
  estado_pedido: string;
  total: number;
  fecha_pedido: string;
  detalles?: OrderDetailDto[];
}

export interface SupplierDto {
  id_proveedor: string;
  id_persona: string;
  ruc_proveedor: string;
  persona?: PersonDto | null;
}

export interface ConsumptionProfileDto {
  id_perfil: string;
  id_usuario: string;
  frecuencia_dias_fc: number | null;
  consumo_semanal_ce: number | null;
  fecha_ultima_compra: string | null;
  fecha_estimada_agotamiento: string | null;
}

export interface NotificationDto {
  id_notificacion: string;
  id_usuario: string;
  tipo_destinatario: string;
  mensaje: string;
  estado_envio: string;
  fecha_envio: string;
}

export interface ReplenishmentDto {
  id_solicitud: string;
  id_proveedor: string | null;
  id_alerta_stock: string;
  id_usuario_bodeguero: string;
  nombre_proveedor: string | null;
  correo_proveedor: string | null;
  cantidad_solicitada: number;
  estado_solicitud: string;
  fecha_envio: string;
}

/* ------------------------------------------------------------------ */
/* Operaciones por microservicio                                       */
/* ------------------------------------------------------------------ */

export interface RegisterPayload {
  username: string;
  password: string;
  person: {
    identificacion: string;
    nombres: string;
    apellidos: string;
    correo?: string | null;
    telefono?: string | null;
    direccion?: string | null;
  };
}

export interface RoleDto {
  id_rol: string;
  nombre: string;
  descripcion: string | null;
  estado: boolean;
}

export interface CreateUserPayload {
  username: string;
  password: string;
  roleId: string;
  person: {
    identificacion: string;
    nombres: string;
    apellidos: string;
    correo?: string | null;
    telefono?: string | null;
    direccion?: string | null;
  };
}

export const authApi = {
  login: (username: string, password: string) =>
    request<TokenResponse>('auth', '/api/auth/login', {
      method: 'POST',
      body: { username, password },
      auth: false,
    }),

  register: (payload: RegisterPayload) =>
    request<TokenResponse>('auth', '/api/auth/register', {
      method: 'POST',
      body: payload,
      auth: false,
    }),

  logout: () =>
    request<void>('auth', '/api/auth/logout', { method: 'POST', auth: false }),

  me: () => request<UserDto>('auth', '/api/users/me'),

  listUsers: (query?: Query) =>
    request<PageResponse<UserDto>>('auth', '/api/users', { query: { page: 1, limit: 100, ...query } }),

  createUser: (payload: CreateUserPayload) =>
    request<UserDto>('auth', '/api/users', { method: 'POST', body: payload }),

  updateUser: (id: string, payload: Record<string, unknown>) =>
    request<UserDto>('auth', `/api/users/${id}`, { method: 'PATCH', body: payload }),

  listRoles: () => request<RoleDto[]>('auth', '/api/roles'),

  createPerson: (payload: {
    identificacion: string;
    nombres: string;
    apellidos: string;
    correo?: string | null;
    telefono?: string | null;
    direccion?: string | null;
  }) => request<PersonDto>('auth', '/api/personas', { method: 'POST', body: payload }),

  updatePerson: (
    id: string,
    payload: {
      identificacion?: string;
      nombres?: string;
      apellidos?: string;
      correo?: string | null;
      telefono?: string | null;
      direccion?: string | null;
      estado?: boolean;
    },
  ) => request<PersonDto>('auth', `/api/personas/${id}`, { method: 'PATCH', body: payload }),
};

export const inventoryApi = {
  listProducts: (query?: Query) =>
    request<PageResponse<ProductDto>>('inventory', '/api/products', {
      query: { page: 1, limit: 100, ...query },
    }),

  updateProduct: (id: string, payload: Record<string, unknown>) =>
    request<ProductDto>('inventory', `/api/products/${id}`, { method: 'PATCH', body: payload }),

  listMovements: (query?: Query) =>
    request<PageResponse<MovementDto>>('inventory', '/api/movements', {
      query: { page: 1, limit: 100, ...query },
    }),

  createMovement: (payload: {
    id_producto: string;
    tipo_movimiento: InventoryMovementType;
    cantidad: number;
    observacion?: string | null;
  }) => request<MovementDto>('inventory', '/api/movements', { method: 'POST', body: payload }),

  listAlerts: (query?: Query) =>
    request<PageResponse<StockAlertDto>>('inventory', '/api/kardex/alerts', {
      query: { page: 1, limit: 100, ...query },
    }),
};

export const commercialApi = {
  listOrders: (query?: Query) =>
    request<PageResponse<OrderDto>>('commercial', '/api/pedidos', {
      query: { page: 1, limit: 50, ...query },
    }),

  getOrder: (id: string) => request<OrderDto>('commercial', `/api/pedidos/${id}`),

  createOrder: (payload: {
    id_usuario_cliente: string;
    id_usuario_vendedor?: string | null;
    origen_pedido?: string | null;
    estado_pedido: string;
    total: number;
    detalles: Array<{ id_producto: string; cantidad: number; precio_unitario: number }>;
  }) => request<OrderDto>('commercial', '/api/pedidos', { method: 'POST', body: payload }),

  updateOrder: (id: string, payload: Record<string, unknown>) =>
    request<OrderDto>('commercial', `/api/pedidos/${id}`, { method: 'PATCH', body: payload }),

  confirmOrder: (id: string, total?: number) =>
    request<OrderDto>('commercial', `/api/pedidos/${id}`, {
      method: 'PATCH',
      body: { estado_pedido: 'confirmado', ...(total !== undefined && { total }) },
    }),

  listSuppliers: (query?: Query) =>
    request<PageResponse<SupplierDto>>('commercial', '/api/proveedores', {
      query: { page: 1, limit: 100, ...query },
    }),

  createSupplier: (payload: { id_persona: string; ruc_proveedor: string }) =>
    request<SupplierDto>('commercial', '/api/proveedores', { method: 'POST', body: payload }),

  updateSupplier: (id: string, payload: Record<string, unknown>) =>
    request<SupplierDto>('commercial', `/api/proveedores/${id}`, { method: 'PATCH', body: payload }),

  deleteSupplier: (id: string) =>
    request<void>('commercial', `/api/proveedores/${id}`, { method: 'DELETE' }),

  listConsumptionProfiles: (query?: Query) =>
    request<PageResponse<ConsumptionProfileDto>>('commercial', '/api/perfiles-consumo', {
      query: { page: 1, limit: 100, ...query },
    }),

  getMyConsumptionProfile: () =>
    request<ConsumptionProfileDto>('commercial', '/api/perfiles-consumo/me'),

  listNotifications: (query?: Query) =>
    request<PageResponse<NotificationDto>>('commercial', '/api/notificaciones', {
      query: { page: 1, limit: 100, ...query },
    }),

  createNotification: (payload: {
    id_usuario: string;
    tipo_destinatario: string;
    mensaje: string;
    estado_envio: string;
  }) => request<NotificationDto>('commercial', '/api/notificaciones', { method: 'POST', body: payload }),

  updateNotification: (id: string, payload: Record<string, unknown>) =>
    request<NotificationDto>('commercial', `/api/notificaciones/${id}`, {
      method: 'PATCH',
      body: payload,
    }),

  listReplenishments: (query?: Query) =>
    request<PageResponse<ReplenishmentDto>>('commercial', '/api/solicitudes-reabastecimiento', {
      query: { page: 1, limit: 100, ...query },
    }),

  createReplenishment: (payload: {
    id_proveedor?: string | null;
    id_alerta_stock: string;
    id_usuario_bodeguero: string;
    nombre_proveedor?: string | null;
    correo_proveedor?: string | null;
    cantidad_solicitada: number;
    estado_solicitud: string;
  }) =>
    request<ReplenishmentDto>('commercial', '/api/solicitudes-reabastecimiento', {
      method: 'POST',
      body: payload,
    }),

  updateReplenishment: (id: string, payload: Record<string, unknown>) =>
    request<ReplenishmentDto>('commercial', `/api/solicitudes-reabastecimiento/${id}`, {
      method: 'PATCH',
      body: payload,
    }),

  getABCRotation: (fechaInicio: string, fechaFin: string) =>
    request<{
      periodo_inicio: string;
      periodo_fin: string;
      total_unidades_vendidas: number;
      productos: Array<{
        id_producto: string;
        codigo_sku: string;
        nombre: string;
        unidades_vendidas: number;
        participacion_porcentaje: number;
        clasificacion: string;
      }>;
      resumen: { A: number; B: number; C: number };
    }>('commercial', '/api/abc-rotation', {
      query: { fecha_inicio: fechaInicio, fecha_fin: fechaFin },
    }),
};

export function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    const details = error.details as { errors?: Array<{ message?: string }> } | undefined;
    const firstFieldError = details?.errors?.[0]?.message;
    return firstFieldError ? `${error.message}: ${firstFieldError}` : error.message;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
