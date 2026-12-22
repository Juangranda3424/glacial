import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  apiErrorMessage,
  authApi,
  clearAccessToken,
  commercialApi,
  getAccessToken,
  inventoryApi,
  refreshSession,
  setAccessToken,
} from '@/lib/api';
import { Fail, FetchMock, NO_CONTENT, jsonResponse } from './helpers/fetch-mock';

let mock: FetchMock;

beforeEach(() => {
  clearAccessToken();
  mock = new FetchMock().install();
});

describe('access token helpers', () => {
  it('stores, reads and clears the access token', () => {
    expect(getAccessToken()).toBeNull();
    setAccessToken('abc');
    expect(getAccessToken()).toBe('abc');
    clearAccessToken();
    expect(getAccessToken()).toBeNull();
  });
});

describe('request building', () => {
  it('sends JSON body, headers and credentials for login without Authorization', async () => {
    setAccessToken('stale-token');
    mock.on('POST', '/api/auth/login', { accessToken: 'new' });

    const result = await authApi.login('ana@x.com', 'secret123');

    expect(result).toEqual({ accessToken: 'new' });
    const call = mock.calls[0]!;
    expect(call.method).toBe('POST');
    expect(call.url).toBe('/api/auth/login');
    expect(call.credentials).toBe('include');
    expect(call.headers).toEqual({ Accept: 'application/json', 'Content-Type': 'application/json' });
    expect(call.body).toEqual({ username: 'ana@x.com', password: 'secret123' });
  });

  it('adds the Bearer token on authenticated calls and omits Content-Type without a body', async () => {
    setAccessToken('tok');
    mock.on('GET', '/api/users/me', { id_usuario: 'u1' });

    await authApi.me();

    const call = mock.calls[0]!;
    expect(call.method).toBe('GET');
    expect(call.headers).toEqual({ Accept: 'application/json', Authorization: 'Bearer tok' });
    expect(call.body).toBeUndefined();
  });

  it('does not send Authorization when no token is stored', async () => {
    mock.on('GET', '/api/users/me', {});
    await authApi.me();
    expect(mock.calls[0]!.headers.Authorization).toBeUndefined();
  });

  it('serialises query params, skipping null, undefined and empty values', async () => {
    mock.on('GET', '/api/users', { data: [] });

    await authApi.listUsers({ onlyActive: true, search: '', nothing: null, missing: undefined, name: 'ana' });

    expect(mock.calls[0]!.url).toBe('/api/users?page=1&limit=100&onlyActive=true&name=ana');
  });

  it('returns the bare path when every query value is empty', async () => {
    mock.on('GET', '/api/users', { data: [] });
    // page/limit defaults are overridden with empty values, leaving no query string.
    await authApi.listUsers({ page: '', limit: null });
    expect(mock.calls[0]!.url).toBe('/api/users');
  });

  it('returns undefined for 204 responses', async () => {
    mock.on('POST', '/api/auth/logout', NO_CONTENT);
    await expect(authApi.logout()).resolves.toBeUndefined();
  });

  it('returns undefined when the response is not JSON', async () => {
    mock.on('GET', '/api/users/me', new Response('plain', { status: 200, headers: { 'content-type': 'text/plain' } }));
    await expect(authApi.me()).resolves.toBeUndefined();
  });

  it('treats a response without content-type as non JSON', async () => {
    const response = new Response('x', { status: 200 });
    response.headers.delete('content-type');
    mock.on('GET', '/api/users/me', response);
    await expect(authApi.me()).resolves.toBeUndefined();
  });
});

describe('error handling', () => {
  it('wraps network failures as ApiError with status 0', async () => {
    mock.fn.mockRejectedValueOnce(new TypeError('network down'));
    const error = await authApi.me().catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.message).toContain('No se pudo conectar');
  });

  it('uses body.message when present', async () => {
    mock.on('POST', '/api/auth/login', new Fail(400, { message: 'Credenciales inválidas', errors: [{ message: 'x' }] }));
    const error = (await authApi.login('a', 'b').catch((e) => e)) as ApiError;
    expect(error.name).toBe('ApiError');
    expect(error.status).toBe(400);
    expect(error.message).toBe('Credenciales inválidas');
    expect(error.details).toEqual({ message: 'Credenciales inválidas', errors: [{ message: 'x' }] });
  });

  it('falls back to a string detail', async () => {
    mock.on('GET', '/api/users/me', new Fail(422, { message: '  ', detail: 'detalle plano' }));
    expect(((await authApi.me().catch((e) => e)) as ApiError).message).toBe('detalle plano');
  });

  it('falls back to the first array detail msg', async () => {
    mock.on('GET', '/api/users/me', new Fail(422, { detail: [{ msg: 'campo requerido' }] }));
    expect(((await authApi.me().catch((e) => e)) as ApiError).message).toBe('campo requerido');
  });

  it('keeps the generic message when the array detail has no msg', async () => {
    mock.on('GET', '/api/users/me', new Fail(422, { detail: [{}] }));
    expect(((await authApi.me().catch((e) => e)) as ApiError).message).toBe('Error 422');
  });

  it('keeps the generic message when the body is not JSON', async () => {
    mock.on('GET', '/api/users/me', new Response('<html>', { status: 500 }));
    const error = (await authApi.me().catch((e) => e)) as ApiError;
    expect(error.message).toBe('Error 500');
    expect(error.details).toBeUndefined();
  });

  it('keeps the generic message when the body has no known fields', async () => {
    mock.on('GET', '/api/users/me', new Fail(503, {}));
    expect(((await authApi.me().catch((e) => e)) as ApiError).message).toBe('Error 503');
  });
});

describe('token refresh', () => {
  it('refreshes on 401 and retries the original request once with the new token', async () => {
    setAccessToken('expired');
    let attempts = 0;
    mock
      .on('GET', '/api/users/me', (call) =>
        ++attempts === 1 ? new Fail(401, { message: 'expired' }) : { ok: true, auth: call.headers.Authorization },
      )
      .on('POST', '/api/auth/refresh', { accessToken: 'fresh' });

    const result = await authApi.me();

    expect(result).toEqual({ ok: true, auth: 'Bearer fresh' });
    expect(getAccessToken()).toBe('fresh');
    expect(mock.callsTo('POST', '/api/auth/refresh')).toHaveLength(1);
    expect(mock.callsTo('GET', '/api/users/me')).toHaveLength(2);
    expect(mock.callsTo('POST', '/api/auth/refresh')[0]!.credentials).toBe('include');
  });

  it('throws the 401 error when the refresh fails', async () => {
    setAccessToken('expired');
    mock
      .on('GET', '/api/users/me', new Fail(401, { message: 'expired' }))
      .on('POST', '/api/auth/refresh', new Fail(401));

    const error = (await authApi.me().catch((e) => e)) as ApiError;

    expect(error.status).toBe(401);
    expect(getAccessToken()).toBeNull();
    expect(mock.callsTo('GET', '/api/users/me')).toHaveLength(1);
  });

  it('does not loop when the retried request is still 401', async () => {
    mock
      .on('GET', '/api/users/me', new Fail(401, { message: 'nope' }))
      .on('POST', '/api/auth/refresh', { accessToken: 'fresh' });

    const error = (await authApi.me().catch((e) => e)) as ApiError;

    expect(error.status).toBe(401);
    expect(mock.callsTo('GET', '/api/users/me')).toHaveLength(2);
    expect(mock.callsTo('POST', '/api/auth/refresh')).toHaveLength(1);
  });

  it('does not try to refresh unauthenticated calls', async () => {
    mock.on('POST', '/api/auth/login', new Fail(401, { message: 'bad credentials' }));
    const error = (await authApi.login('a', 'b').catch((e) => e)) as ApiError;
    expect(error.message).toBe('bad credentials');
    expect(mock.callsTo('POST', '/api/auth/refresh')).toHaveLength(0);
  });

  it('shares a single in-flight refresh between concurrent callers', async () => {
    let release!: (value: Response) => void;
    mock.on('POST', '/api/auth/refresh', () => new Promise<Response>((resolve) => (release = resolve)));

    const first = refreshSession();
    const second = refreshSession();
    expect(second).toBe(first);
    await vi.waitFor(() => expect(release).toBeTypeOf('function'));
    release(jsonResponse({ accessToken: 'shared' }));

    await expect(first).resolves.toBe(true);
    expect(getAccessToken()).toBe('shared');
    expect(mock.callsTo('POST', '/api/auth/refresh')).toHaveLength(1);
  });

  it('returns false and clears the token when the refresh response has no accessToken', async () => {
    setAccessToken('old');
    mock.on('POST', '/api/auth/refresh', {});
    await expect(refreshSession()).resolves.toBe(false);
    expect(getAccessToken()).toBeNull();
  });

  it('returns false when the refresh request itself fails', async () => {
    setAccessToken('old');
    mock.fn.mockRejectedValueOnce(new Error('offline'));
    await expect(refreshSession()).resolves.toBe(false);
    expect(getAccessToken()).toBeNull();
  });
});

describe('endpoint wrappers', () => {
  beforeEach(() => {
    for (const method of ['GET', 'POST', 'PATCH', 'DELETE']) mock.on(method, /.*/, {});
  });

  const cases: Array<[string, () => Promise<unknown>, string, string, unknown?]> = [
    ['authApi.register', () => authApi.register({ username: 'u', password: 'p', person: { identificacion: '1', nombres: 'A', apellidos: 'B' } }), 'POST', '/api/auth/register', { username: 'u', password: 'p', person: { identificacion: '1', nombres: 'A', apellidos: 'B' } }],
    ['authApi.createPerson', () => authApi.createPerson({ identificacion: '1', nombres: 'A', apellidos: 'B' }), 'POST', '/api/personas', { identificacion: '1', nombres: 'A', apellidos: 'B' }],
    ['authApi.updatePerson', () => authApi.updatePerson('p1', { nombres: 'Z' }), 'PATCH', '/api/personas/p1', { nombres: 'Z' }],
    ['authApi.createUser', () => authApi.createUser({ username: 'u', password: 'p', roleId: 'r1', person: { identificacion: '1', nombres: 'A', apellidos: 'B' } }), 'POST', '/api/users', { username: 'u', password: 'p', roleId: 'r1', person: { identificacion: '1', nombres: 'A', apellidos: 'B' } }],
    ['authApi.updateUser', () => authApi.updateUser('u1', { estado: false }), 'PATCH', '/api/users/u1', { estado: false }],
    ['inventoryApi.listProducts', () => inventoryApi.listProducts(), 'GET', '/api/products?page=1&limit=100'],
    ['inventoryApi.updateProduct', () => inventoryApi.updateProduct('p1', { estado: false }), 'PATCH', '/api/products/p1', { estado: false }],
    ['inventoryApi.listMovements', () => inventoryApi.listMovements({ page: 2 }), 'GET', '/api/movements?page=2&limit=100'],
    ['inventoryApi.createMovement', () => inventoryApi.createMovement({ id_producto: 'p', tipo_movimiento: 'ENTRADA', cantidad: 3 }), 'POST', '/api/movements', { id_producto: 'p', tipo_movimiento: 'ENTRADA', cantidad: 3 }],
    ['inventoryApi.listAlerts', () => inventoryApi.listAlerts({ estado: 'PENDIENTE' }), 'GET', '/api/kardex/alerts?page=1&limit=100&estado=PENDIENTE'],
    ['commercialApi.listOrders', () => commercialApi.listOrders(), 'GET', '/api/pedidos?page=1&limit=50'],
    ['commercialApi.getOrder', () => commercialApi.getOrder('o1'), 'GET', '/api/pedidos/o1'],
    ['commercialApi.createOrder', () => commercialApi.createOrder({ id_usuario_cliente: 'c', estado_pedido: 'pendiente', total: 1, detalles: [] }), 'POST', '/api/pedidos', { id_usuario_cliente: 'c', estado_pedido: 'pendiente', total: 1, detalles: [] }],
    ['commercialApi.updateOrder', () => commercialApi.updateOrder('o1', { total: 5 }), 'PATCH', '/api/pedidos/o1', { total: 5 }],
    ['commercialApi.listSuppliers', () => commercialApi.listSuppliers({ only_active: false }), 'GET', '/api/proveedores?page=1&limit=100&only_active=false'],
    ['commercialApi.createSupplier', () => commercialApi.createSupplier({ id_persona: 'p', ruc_proveedor: 'r' }), 'POST', '/api/proveedores', { id_persona: 'p', ruc_proveedor: 'r' }],
    ['commercialApi.updateSupplier', () => commercialApi.updateSupplier('s1', { ruc_proveedor: 'r2' }), 'PATCH', '/api/proveedores/s1', { ruc_proveedor: 'r2' }],
    ['commercialApi.deleteSupplier', () => commercialApi.deleteSupplier('s1'), 'DELETE', '/api/proveedores/s1'],
    ['commercialApi.listConsumptionProfiles', () => commercialApi.listConsumptionProfiles(), 'GET', '/api/perfiles-consumo?page=1&limit=100'],
    ['commercialApi.getMyConsumptionProfile', () => commercialApi.getMyConsumptionProfile(), 'GET', '/api/perfiles-consumo/me'],
    ['commercialApi.listNotifications', () => commercialApi.listNotifications(), 'GET', '/api/notificaciones?page=1&limit=100'],
    ['commercialApi.createNotification', () => commercialApi.createNotification({ id_usuario: 'u', tipo_destinatario: 'CLIENTE', mensaje: 'm', estado_envio: 'ENVIADO' }), 'POST', '/api/notificaciones', { id_usuario: 'u', tipo_destinatario: 'CLIENTE', mensaje: 'm', estado_envio: 'ENVIADO' }],
    ['commercialApi.updateNotification', () => commercialApi.updateNotification('n1', { estado_envio: 'LEIDA' }), 'PATCH', '/api/notificaciones/n1', { estado_envio: 'LEIDA' }],
    ['commercialApi.listReplenishments', () => commercialApi.listReplenishments(), 'GET', '/api/solicitudes-reabastecimiento?page=1&limit=100'],
    ['commercialApi.createReplenishment', () => commercialApi.createReplenishment({ id_alerta_stock: 'a', id_usuario_bodeguero: 'b', cantidad_solicitada: 2, estado_solicitud: 'enviada' }), 'POST', '/api/solicitudes-reabastecimiento', { id_alerta_stock: 'a', id_usuario_bodeguero: 'b', cantidad_solicitada: 2, estado_solicitud: 'enviada' }],
    ['commercialApi.updateReplenishment', () => commercialApi.updateReplenishment('r1', { estado_solicitud: 'recibida' }), 'PATCH', '/api/solicitudes-reabastecimiento/r1', { estado_solicitud: 'recibida' }],
  ];

  it.each(cases)('%s calls the expected endpoint', async (_name, run, method, url, body) => {
    await run();
    const call = mock.calls[0]!;
    expect(call.method).toBe(method);
    expect(call.url).toBe(url);
    expect(call.body).toEqual(body);
  });
});

describe('apiErrorMessage', () => {
  it('appends the first field error of an ApiError', () => {
    const error = new ApiError(400, 'Validación', { errors: [{ message: 'correo inválido' }] });
    expect(apiErrorMessage(error, 'fallback')).toBe('Validación: correo inválido');
  });

  it('returns the ApiError message when there are no field errors', () => {
    expect(apiErrorMessage(new ApiError(500, 'Boom'), 'fallback')).toBe('Boom');
    expect(apiErrorMessage(new ApiError(500, 'Boom', { errors: [] }), 'fallback')).toBe('Boom');
  });

  it('returns the message of a plain Error', () => {
    expect(apiErrorMessage(new Error('plain'), 'fallback')).toBe('plain');
  });

  it('uses the fallback for empty errors and non errors', () => {
    expect(apiErrorMessage(new Error(''), 'fallback')).toBe('fallback');
    expect(apiErrorMessage('string', 'fallback')).toBe('fallback');
    expect(apiErrorMessage(undefined, 'fallback')).toBe('fallback');
  });
});

describe('base URLs from the environment', () => {
  it('prefixes every service with its configured base URL', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_AUTH_API_URL', 'http://auth.test');
    vi.stubEnv('VITE_INVENTORY_API_URL', 'http://inv.test');
    vi.stubEnv('VITE_COMMERCIAL_API_URL', 'http://com.test');
    const fresh = await import('@/lib/api');
    mock.on('GET', /.*/, {});
    mock.on('POST', /.*/, { accessToken: 't' });

    await fresh.authApi.me();
    await fresh.inventoryApi.listProducts();
    await fresh.commercialApi.getOrder('o1');
    await fresh.refreshSession();

    expect(mock.calls.map((c) => c.path)).toEqual([
      'http://auth.test/api/users/me',
      'http://inv.test/api/products',
      'http://com.test/api/pedidos/o1',
      'http://auth.test/api/auth/refresh',
    ]);
  });
});
