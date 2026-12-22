import request from 'supertest';
import type { Express } from 'express';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { callsOf, createSupabaseMock } from './supabase-mock.js';
import { signTestToken } from './fixtures.js';

const mock = vi.hoisted(() => ({ current: undefined as unknown as ReturnType<typeof import('./supabase-mock.js').createSupabaseMock> }));

vi.mock('../src/config/supabase.js', async () => {
    const { createSupabaseMock } = await import('./supabase-mock.js');
    mock.current = createSupabaseMock();
    return { supabase: mock.current.client };
});

const ID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const CAT = 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e';
const USER = '11111111-1111-1111-1111-111111111111';

const admin = () => `Bearer ${signTestToken({ roles: ['ADMIN'] })}`;
const bodeguero = () => `Bearer ${signTestToken({ roles: ['BODEGUERO'] })}`;
const cliente = () => `Bearer ${signTestToken({ roles: ['CLIENTE'] })}`;

let app: Express;

beforeAll(async () => {
    const { loadApp } = await import('./app-harness.js');
    app = await loadApp();
});

beforeEach(() => {
    mock.current.reset();
    mock.current.client.from.mockClear();
    mock.current.client.rpc.mockClear();
    vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('GET /health y seguridad general', () => {
    it('responde OK sin autenticación y sin x-powered-by', async () => {
        const res = await request(app).get('/health');
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('OK');
        expect(new Date(res.body.timestamp).toString()).not.toBe('Invalid Date');
        expect(res.headers['x-powered-by']).toBeUndefined();
    });

    it('aplica CORS solo para el frontend configurado', async () => {
        const res = await request(app).get('/health').set('Origin', 'http://localhost:5173');
        expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
        expect(res.headers['access-control-allow-credentials']).toBe('true');
    });

    it.each([
        ['/api/categories'], ['/api/products'], ['/api/movements'], ['/api/kardex/alerts'],
    ])('%s exige token (401)', async (path) => {
        const res = await request(app).get(path);
        expect(res.status).toBe(401);
        expect(res.body).toEqual({ message: 'Token requerido' });
    });

    it('rechaza un token con firma inválida (401)', async () => {
        const res = await request(app).get('/api/categories').set('Authorization', 'Bearer abc.def.ghi');
        expect(res.status).toBe(401);
        expect(res.body).toEqual({ message: 'Token inválido o vencido' });
    });

    it('rechaza un refresh token (401)', async () => {
        const token = signTestToken({ type: 'refresh' });
        const res = await request(app).get('/api/categories').set('Authorization', `Bearer ${token}`);
        expect(res.status).toBe(401);
        expect(res.body).toEqual({ message: 'Token inválido' });
    });

    it('JSON mal formado responde 400', async () => {
        const res = await request(app)
            .post('/api/categories')
            .set('Authorization', admin())
            .set('Content-Type', 'application/json')
            .send('{"nombre": ');
        expect(res.status).toBe(400);
        expect(res.body).toEqual({ message: 'JSON mal formado' });
    });

    it('error inesperado responde 500 genérico', async () => {
        mock.current.enqueue({ error: new Error('boom') });
        const res = await request(app).get('/api/categories').set('Authorization', admin());
        expect(res.status).toBe(500);
        expect(res.body).toEqual({ message: 'Error interno del servidor' });
    });

    it('mapea códigos de PostgreSQL (23505 -> 409)', async () => {
        mock.current.enqueue({ error: { code: '23505' } });
        const res = await request(app)
            .post('/api/categories').set('Authorization', admin()).send({ nombre: 'Dup' });
        expect(res.status).toBe(409);
        expect(res.body).toEqual({ message: 'Ya existe un registro con esos datos' });
    });
});

describe('/api/categories', () => {
    it('GET lista todas las categorías', async () => {
        const [b] = mock.current.enqueue({ data: [{ id_categoria: CAT, nombre: 'A' }] });
        const res = await request(app).get('/api/categories').set('Authorization', cliente());
        expect(res.status).toBe(200);
        expect(res.body).toEqual([{ id_categoria: CAT, nombre: 'A' }]);
        expect(b!.calls.map(([m]) => m)).not.toContain('eq');
    });

    it('GET ?onlyActive=true filtra por estado', async () => {
        const [b] = mock.current.enqueue({ data: [] });
        const res = await request(app).get('/api/categories?onlyActive=true').set('Authorization', admin());
        expect(res.status).toBe(200);
        expect(b!.calls).toContainEqual(['eq', ['estado', true]]);
    });

    it('GET ?onlyActive=maybe responde 400 con detalle', async () => {
        const res = await request(app).get('/api/categories?onlyActive=maybe').set('Authorization', admin());
        expect(res.status).toBe(400);
        expect(res.body.message).toBe('Datos inválidos');
    });

    it('GET /:id devuelve la categoría', async () => {
        mock.current.enqueue({ data: { id_categoria: CAT, nombre: 'A' } });
        const res = await request(app).get(`/api/categories/${CAT}`).set('Authorization', cliente());
        expect(res.status).toBe(200);
        expect(res.body.nombre).toBe('A');
    });

    it('GET /:id responde 404 si no existe', async () => {
        mock.current.enqueue({ data: null });
        const res = await request(app).get(`/api/categories/${CAT}`).set('Authorization', admin());
        expect(res.status).toBe(404);
        expect(res.body).toEqual({ message: 'Categoría no encontrada' });
    });

    it('POST crea (201) con staff', async () => {
        const [b] = mock.current.enqueue({ data: { id_categoria: CAT, nombre: 'Nueva' } });
        const res = await request(app)
            .post('/api/categories').set('Authorization', bodeguero()).send({ nombre: '  Nueva ' });
        expect(res.status).toBe(201);
        expect(res.body.nombre).toBe('Nueva');
        expect(b!.calls).toContainEqual(['insert', [{ nombre: 'Nueva' }]]);
    });

    it('POST responde 403 a un cliente', async () => {
        const res = await request(app).post('/api/categories').set('Authorization', cliente()).send({ nombre: 'X' });
        expect(res.status).toBe(403);
        expect(res.body).toEqual({ message: 'No tienes permiso' });
    });

    it('POST responde 400 con el campo inválido', async () => {
        const res = await request(app).post('/api/categories').set('Authorization', admin()).send({ nombre: '' });
        expect(res.status).toBe(400);
        expect(res.body.errors).toEqual([expect.objectContaining({ field: 'nombre' })]);
    });

    it('PATCH actualiza', async () => {
        mock.current.enqueue({ data: { id_categoria: CAT } }, { data: { id_categoria: CAT, nombre: 'Z' } });
        const res = await request(app)
            .patch(`/api/categories/${CAT}`).set('Authorization', admin()).send({ nombre: 'Z' });
        expect(res.status).toBe(200);
        expect(res.body.nombre).toBe('Z');
    });

    it('PATCH estado=false con productos activos responde 409', async () => {
        mock.current.enqueue({ data: { id_categoria: CAT } }, { count: 2 });
        const res = await request(app)
            .patch(`/api/categories/${CAT}`).set('Authorization', admin()).send({ estado: false });
        expect(res.status).toBe(409);
        expect(res.body.message).toMatch(/productos activos/);
    });

    it('DELETE desactiva y responde 204', async () => {
        mock.current.enqueue(
            { data: { id_categoria: CAT } }, { count: 0 }, { data: { id_categoria: CAT, estado: false } }, { data: {} }
        );
        const res = await request(app).delete(`/api/categories/${CAT}`).set('Authorization', admin());
        expect(res.status).toBe(204);
        expect(res.text).toBe('');
    });
});

describe('/api/products', () => {
    const product = { id_producto: ID, id_categoria: CAT, codigo_sku: 'S1', nombre: 'Guante', stock_actual: 0, estado: true };
    const body = { id_categoria: CAT, codigo_sku: 'S1', nombre: 'Guante', precio_unitario: 12.5 };

    it('GET como staff lista sin forzar activos', async () => {
        const [b] = mock.current.enqueue({ data: [product], count: 1 });
        const res = await request(app).get('/api/products?page=1&limit=5').set('Authorization', bodeguero());
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ data: [product], page: 1, limit: 5, total: 1 });
        expect(b!.calls).not.toContainEqual(['eq', ['estado', true]]);
    });

    it('GET como cliente fuerza solo activos', async () => {
        const [b] = mock.current.enqueue({ data: [], count: 0 });
        const res = await request(app).get('/api/products').set('Authorization', cliente());
        expect(res.status).toBe(200);
        expect(b!.calls).toContainEqual(['eq', ['estado', true]]);
    });

    it('GET con limit fuera de rango responde 400', async () => {
        const res = await request(app).get('/api/products?limit=1000').set('Authorization', admin());
        expect(res.status).toBe(400);
    });

    it('GET /:id devuelve o 404', async () => {
        mock.current.enqueue({ data: product });
        const ok = await request(app).get(`/api/products/${ID}`).set('Authorization', cliente());
        expect(ok.status).toBe(200);
        expect(ok.body.codigo_sku).toBe('S1');

        mock.current.enqueue({ data: null });
        const nf = await request(app).get(`/api/products/${ID}`).set('Authorization', cliente());
        expect(nf.status).toBe(404);
        expect(nf.body).toEqual({ message: 'Producto no encontrado' });
    });

    it('POST sin stock inicial crea el producto', async () => {
        mock.current.enqueue({ data: { id_categoria: CAT, estado: true } }, { data: product });
        const res = await request(app).post('/api/products').set('Authorization', admin()).send(body);
        expect(res.status).toBe(201);
        expect(res.body).toEqual(product);
        expect(mock.current.client.rpc).not.toHaveBeenCalled();
    });

    it('POST con stock inicial registra la entrada con el usuario del token', async () => {
        mock.current.enqueue(
            { data: { id_categoria: CAT, estado: true } },
            { data: product },
            { data: { id_movimiento: 'm1' } },
            { data: { ...product, stock_actual: 10 } }
        );
        const res = await request(app)
            .post('/api/products').set('Authorization', admin()).send({ ...body, stock_inicial: 10 });
        expect(res.status).toBe(201);
        expect(res.body.stock_actual).toBe(10);
        expect(mock.current.client.rpc).toHaveBeenCalledWith('fn_registrar_movimiento', {
            p_id_producto: ID, p_id_usuario: USER, p_tipo: 'ENTRADA', p_cantidad: 10, p_observacion: 'Stock inicial',
        });
    });

    it('POST con categoría inexistente o inactiva responde 400', async () => {
        mock.current.enqueue({ data: null });
        const a = await request(app).post('/api/products').set('Authorization', admin()).send(body);
        expect(a.status).toBe(400);
        expect(a.body).toEqual({ message: 'La categoría no existe' });

        mock.current.enqueue({ data: { estado: false } });
        const b = await request(app).post('/api/products').set('Authorization', admin()).send(body);
        expect(b.body).toEqual({ message: 'La categoría está inactiva' });
    });

    it('POST rechaza campos desconocidos (strict) y a clientes', async () => {
        const strict = await request(app)
            .post('/api/products').set('Authorization', admin()).send({ ...body, stock_actual: 99 });
        expect(strict.status).toBe(400);

        const forbidden = await request(app).post('/api/products').set('Authorization', cliente()).send(body);
        expect(forbidden.status).toBe(403);
    });

    it('PATCH actualiza validando la categoría nueva', async () => {
        mock.current.enqueue(
            { data: product }, { data: product }, { data: { estado: true } },
            { data: { ...product, nombre: 'N' } }, { data: {} }
        );
        const res = await request(app)
            .patch(`/api/products/${ID}`).set('Authorization', admin()).send({ nombre: 'N', id_categoria: CAT });
        expect(res.status).toBe(200);
        expect(res.body.nombre).toBe('N');
        expect(mock.current.client.from).toHaveBeenCalledWith('AUDITLOG');
    });

    it('DELETE desactiva (204)', async () => {
        mock.current.enqueue(
            { data: product }, { data: product }, { data: { ...product, estado: false } }, { data: {} }
        );
        const res = await request(app).delete(`/api/products/${ID}`).set('Authorization', admin());
        expect(res.status).toBe(204);
        expect(mock.current.client.from).toHaveBeenCalledWith('AUDITLOG');
    });
});

describe('POST /api/products/:id/3d-model', () => {
    const url = `/api/products/${ID}/3d-model`;
    const product = { id_producto: ID, id_categoria: CAT, codigo_sku: 'S1', nombre: 'Guante', estado: true };

    it('responde 400 cuando no se adjunta archivo', async () => {
        const res = await request(app).post(url).set('Authorization', admin());
        expect(res.status).toBe(400);
        expect(res.body).toEqual({ message: 'No se proporcionó ningún archivo' });
    });

    it('guarda un .glb binario como data URL', async () => {
        mock.current.enqueue({ data: product }, { data: {} }, { data: {} });
        const res = await request(app)
            .post(url).set('Authorization', admin())
            .attach('model', Buffer.from('glb'), { filename: 'modelo.glb', contentType: 'model/gltf-binary' });

        expect(res.status).toBe(200);
        expect(res.body.url_modelo_3d).toBe('data:model/gltf-binary;base64,Z2xi');
        expect(mock.current.client.from).toHaveBeenCalledWith('AUDITLOG');
    });

    it('acepta un .gltf con MIME octet-stream', async () => {
        mock.current.enqueue({ data: product }, { data: {} }, { data: {} });
        const res = await request(app)
            .post(url).set('Authorization', bodeguero())
            .attach('model', Buffer.from('{}'), 'modelo.gltf');

        expect(res.status).toBe(200);
        expect(res.body.url_modelo_3d).toBe('data:model/gltf+json;base64,e30=');
    });

    it('rechaza extensiones distintas de .glb/.gltf', async () => {
        const res = await request(app)
            .post(url).set('Authorization', admin())
            .attach('model', Buffer.from('x'), 'modelo.txt');

        expect(res.status).toBe(500);
        expect(res.body).toEqual({ message: 'Error interno del servidor' });
    });

    it('rechaza un MIME que no corresponde a un modelo 3D', async () => {
        const res = await request(app)
            .post(url).set('Authorization', admin())
            .attach('model', Buffer.from('x'), { filename: 'modelo.glb', contentType: 'text/plain' });

        expect(res.status).toBe(500);
    });

    it('rechaza archivos mayores a 3.5 MB con 413', async () => {
        const res = await request(app)
            .post(url).set('Authorization', admin())
            .attach('model', Buffer.alloc(3.5 * 1024 * 1024 + 1), 'modelo.glb');

        expect(res.status).toBe(413);
        expect(res.body).toEqual({ message: 'El archivo excede el tamaño máximo de 3.5 MB' });
    });
});

describe('/api/movements', () => {
    const movement = { id_movimiento: 'm1', id_producto: ID, tipo_movimiento: 'ENTRADA', cantidad: 5 };

    it('POST registra usando el usuario del token y no el del body', async () => {
        mock.current.enqueue({ data: movement });
        const res = await request(app)
            .post('/api/movements').set('Authorization', bodeguero())
            .send({ id_producto: ID, tipo_movimiento: 'ENTRADA', cantidad: 5 });
        expect(res.status).toBe(201);
        expect(res.body).toEqual(movement);
        expect(mock.current.client.rpc).toHaveBeenCalledWith(
            'fn_registrar_movimiento',
            expect.objectContaining({ p_id_usuario: USER, p_cantidad: 5 })
        );
    });

    it('POST con id_usuario en el body es rechazado (strict)', async () => {
        const res = await request(app)
            .post('/api/movements').set('Authorization', admin())
            .send({ id_producto: ID, tipo_movimiento: 'ENTRADA', cantidad: 5, id_usuario: 'x' });
        expect(res.status).toBe(400);
    });

    it('POST traduce GL001 -> 404 y GL002 -> 409', async () => {
        const payload = { id_producto: ID, tipo_movimiento: 'SALIDA', cantidad: 5 };
        mock.current.enqueue({ error: { code: 'GL001' } });
        const nf = await request(app).post('/api/movements').set('Authorization', admin()).send(payload);
        expect(nf.status).toBe(404);
        expect(nf.body).toEqual({ message: 'Producto no encontrado o inactivo' });

        mock.current.enqueue({ error: { code: 'GL002', message: 'Stock insuficiente' } });
        const conflict = await request(app).post('/api/movements').set('Authorization', admin()).send(payload);
        expect(conflict.status).toBe(409);
        expect(conflict.body).toEqual({ message: 'Stock insuficiente' });
    });

    it('POST con referencia inválida (23503) responde 400', async () => {
        mock.current.enqueue({ error: { code: '23503' } });
        const res = await request(app)
            .post('/api/movements').set('Authorization', admin())
            .send({ id_producto: ID, tipo_movimiento: 'ENTRADA', cantidad: 1 });
        expect(res.status).toBe(400);
        expect(res.body).toEqual({ message: 'Referencia, identificador o valor inválido' });
    });

    it.each(['AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO'] as const)(
        'POST con %s registra la auditoría del ajuste', async (tipo) => {
            // First: RPC call for movement registration
            // Second: FROM call for audit logging
            const [, audit] = mock.current.enqueue({ data: movement }, { data: {} });
            const res = await request(app)
                .post('/api/movements').set('Authorization', bodeguero())
                .send({ id_producto: ID, tipo_movimiento: tipo, cantidad: 2, observacion: 'Conteo físico' });

            expect(res.status).toBe(201);
            expect(mock.current.client.from).toHaveBeenCalledWith('AUDITLOG');
            expect(callsOf(audit!, 'insert')).toEqual([[
                expect.objectContaining({
                    ID_USUARIO: USER,
                    ENTIDAD_AFECTADA: 'MOVIMIENTO_INVENTARIO',
                    ACCION: 'CREATE',
                    VALOR_ANTERIOR: null,
                    VALOR_NUEVO: JSON.stringify({
                        id_producto: ID,
                        tipo_movimiento: tipo,
                        cantidad: 2,
                        justificacion: 'Conteo físico',
                    }),
                }),
            ]]);
        }
    );

    it('rechaza a roles no staff (403)', async () => {
        const res = await request(app).get('/api/movements').set('Authorization', cliente());
        expect(res.status).toBe(403);
    });

    it('GET lista con filtros', async () => {
        const [b] = mock.current.enqueue({ data: [movement], count: 1 });
        const res = await request(app)
            .get(`/api/movements?productId=${ID}&tipo=ENTRADA&desde=2026-01-01&hasta=2026-01-31`)
            .set('Authorization', admin());
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ data: [movement], page: 1, limit: 20, total: 1 });
        expect(b!.calls).toContainEqual(['eq', ['tipo_movimiento', 'ENTRADA']]);
    });

    it('GET con fecha inválida responde 400', async () => {
        const res = await request(app).get('/api/movements?desde=2026-13-45').set('Authorization', admin());
        expect(res.status).toBe(400);
    });

    it('GET /:id devuelve, 404 si no existe y 400 si el id no es uuid', async () => {
        mock.current.enqueue({ data: movement });
        const ok = await request(app).get(`/api/movements/${ID}`).set('Authorization', admin());
        expect(ok.status).toBe(200);

        mock.current.enqueue({ data: null });
        const nf = await request(app).get(`/api/movements/${ID}`).set('Authorization', admin());
        expect(nf.status).toBe(404);
        expect(nf.body).toEqual({ message: 'Movimiento no encontrado' });

        const bad = await request(app).get('/api/movements/abc').set('Authorization', admin());
        expect(bad.status).toBe(400);
    });
});

describe('/api/kardex', () => {
    it('GET /:productId arma el kardex con saldos', async () => {
        mock.current.enqueue(
            { data: { id_producto: ID, codigo_sku: 'S1', nombre: 'Guante', stock_actual: 6 } },
            {
                data: [
                    { id_movimiento: 'm1', tipo_movimiento: 'ENTRADA', cantidad: 10, stock_resultante: 10, fecha_movimiento: 'f1', observacion: null, bodeguero: { username: 'ana' } },
                    { id_movimiento: 'm2', tipo_movimiento: 'SALIDA', cantidad: 4, stock_resultante: 6, fecha_movimiento: 'f2', observacion: 'venta', bodeguero: null },
                ],
            }
        );
        const res = await request(app).get(`/api/kardex/${ID}?desde=2026-01-01&limit=10`).set('Authorization', bodeguero());
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({
            saldo_inicial: 0, total_entradas: 10, total_salidas: 4, saldo_final: 6, truncado: false,
            periodo: { desde: '2026-01-01', hasta: null },
        });
        expect(res.body.movimientos).toHaveLength(2);
        expect(res.body.movimientos[0].usuario).toBe('ana');
    });

    it('GET /:productId responde 404 si el producto no existe y 400 con id inválido', async () => {
        mock.current.enqueue({ data: null });
        const nf = await request(app).get(`/api/kardex/${ID}`).set('Authorization', admin());
        expect(nf.status).toBe(404);

        const bad = await request(app).get('/api/kardex/xyz').set('Authorization', admin());
        expect(bad.status).toBe(400);
    });

    it('GET /alerts lista alertas filtradas por estado', async () => {
        const [b] = mock.current.enqueue({ data: [{ id_alerta_stock: 'a1' }], count: 1 });
        const res = await request(app).get('/api/kardex/alerts?estado=PENDIENTE').set('Authorization', admin());
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ data: [{ id_alerta_stock: 'a1' }], page: 1, limit: 20, total: 1 });
        expect(b!.calls).toContainEqual(['eq', ['estado_alerta', 'PENDIENTE']]);
    });

    it('GET /alerts con estado inválido responde 400 y con cliente 403', async () => {
        const bad = await request(app).get('/api/kardex/alerts?estado=OTRO').set('Authorization', admin());
        expect(bad.status).toBe(400);
        const forbidden = await request(app).get('/api/kardex/alerts').set('Authorization', cliente());
        expect(forbidden.status).toBe(403);
    });
});

describe('createSupabaseMock', () => {
    it('falla con claridad si no hay respuesta en cola', () => {
        const m = createSupabaseMock();
        expect(() => m.client.from()).toThrow('No hay respuesta de supabase en cola');
    });
});
