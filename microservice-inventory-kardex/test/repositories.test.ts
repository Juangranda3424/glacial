import { beforeEach, describe, expect, it, vi } from 'vitest';
import { callsOf, createSupabaseMock } from './supabase-mock.js';

const mock = vi.hoisted(() => ({ current: undefined as unknown as ReturnType<typeof import('./supabase-mock.js').createSupabaseMock> }));

vi.mock('../src/config/supabase.js', async () => {
    const { createSupabaseMock } = await import('./supabase-mock.js');
    mock.current = createSupabaseMock();
    return { supabase: mock.current.client };
});

import { alertRepository } from '../src/repositories/alert.repository.js';
import { categoryRepository } from '../src/repositories/category.repository.js';
import { movementRepository } from '../src/repositories/movement.repository.js';
import { productRepository } from '../src/repositories/product.repository.js';

const dbError = { code: '23505', message: 'duplicate' };

beforeEach(() => {
    mock.current.reset();
    mock.current.client.from.mockClear();
    mock.current.client.rpc.mockClear();
});

describe('alertRepository.list', () => {
    it('pagina y filtra por estado', async () => {
        const [b] = mock.current.enqueue({ data: [{ id_alerta_stock: 'a1' }], count: 7 });
        const result = await alertRepository.list(2, 5, 'PENDIENTE');

        expect(mock.current.client.from).toHaveBeenCalledWith('alertastockcritico');
        expect(callsOf(b!, 'range')).toEqual([[5, 9]]);
        expect(callsOf(b!, 'eq')).toEqual([['estado_alerta', 'PENDIENTE']]);
        expect(result).toEqual({ data: [{ id_alerta_stock: 'a1' }], page: 2, limit: 5, total: 7 });
    });

    it('sin estado no filtra y tolera data/count nulos', async () => {
        const [b] = mock.current.enqueue({ data: null, count: null });
        const result = await alertRepository.list(1, 20);

        expect(callsOf(b!, 'eq')).toEqual([]);
        expect(result).toEqual({ data: [], page: 1, limit: 20, total: 0 });
    });

    it('lanza el error de supabase', async () => {
        mock.current.enqueue({ error: dbError });
        await expect(alertRepository.list(1, 20)).rejects.toBe(dbError);
    });
});

describe('categoryRepository', () => {
    it('create inserta y devuelve la fila', async () => {
        const [b] = mock.current.enqueue({ data: { id_categoria: 'c1' } });
        const result = await categoryRepository.create({ nombre: 'Fríos' });

        expect(mock.current.client.from).toHaveBeenCalledWith('categoria');
        expect(callsOf(b!, 'insert')).toEqual([[{ nombre: 'Fríos' }]]);
        expect(result).toEqual({ id_categoria: 'c1' });
    });

    it('create lanza el error', async () => {
        mock.current.enqueue({ error: dbError });
        await expect(categoryRepository.create({ nombre: 'x' })).rejects.toBe(dbError);
    });

    it('list filtra solo activas cuando se pide', async () => {
        const [b] = mock.current.enqueue({ data: [{ id_categoria: 'c1' }] });
        expect(await categoryRepository.list(true)).toEqual([{ id_categoria: 'c1' }]);
        expect(callsOf(b!, 'eq')).toEqual([['estado', true]]);
    });

    it('list sin filtro devuelve [] si data es nulo', async () => {
        const [b] = mock.current.enqueue({ data: null });
        expect(await categoryRepository.list()).toEqual([]);
        expect(callsOf(b!, 'eq')).toEqual([]);
    });

    it('list lanza el error', async () => {
        mock.current.enqueue({ error: dbError });
        await expect(categoryRepository.list()).rejects.toBe(dbError);
    });

    it('getById devuelve la fila o null', async () => {
        const [b] = mock.current.enqueue({ data: { id_categoria: 'c1' } });
        expect(await categoryRepository.getById('c1')).toEqual({ id_categoria: 'c1' });
        expect(callsOf(b!, 'eq')).toEqual([['id_categoria', 'c1']]);

        mock.current.enqueue({ data: null });
        expect(await categoryRepository.getById('zz')).toBeNull();
    });

    it('getById lanza el error', async () => {
        mock.current.enqueue({ error: dbError });
        await expect(categoryRepository.getById('c1')).rejects.toBe(dbError);
    });

    it('update aplica los cambios por id', async () => {
        const [b] = mock.current.enqueue({ data: { id_categoria: 'c1', nombre: 'N' } });
        const result = await categoryRepository.update('c1', { nombre: 'N' });
        expect(callsOf(b!, 'update')).toEqual([[{ nombre: 'N' }]]);
        expect(callsOf(b!, 'eq')).toEqual([['id_categoria', 'c1']]);
        expect(result).toEqual({ id_categoria: 'c1', nombre: 'N' });
    });

    it('update lanza el error', async () => {
        mock.current.enqueue({ error: dbError });
        await expect(categoryRepository.update('c1', {})).rejects.toBe(dbError);
    });

    it('countActiveProducts devuelve el conteo (0 si es nulo)', async () => {
        const [b] = mock.current.enqueue({ count: 3 });
        expect(await categoryRepository.countActiveProducts('c1')).toBe(3);
        expect(callsOf(b!, 'eq')).toEqual([['id_categoria', 'c1'], ['estado', true]]);

        mock.current.enqueue({ count: null });
        expect(await categoryRepository.countActiveProducts('c1')).toBe(0);
    });

    it('countActiveProducts lanza el error', async () => {
        mock.current.enqueue({ error: dbError });
        await expect(categoryRepository.countActiveProducts('c1')).rejects.toBe(dbError);
    });
});

describe('productRepository', () => {
    it('create inserta y devuelve el producto', async () => {
        const [b] = mock.current.enqueue({ data: { id_producto: 'p1' } });
        const input = {
            id_categoria: 'c1', codigo_sku: 'S', nombre: 'N', precio_unitario: 1, punto_reorden: 0,
        };
        expect(await productRepository.create(input)).toEqual({ id_producto: 'p1' });
        expect(callsOf(b!, 'insert')).toEqual([[input]]);
    });

    it('create lanza el error', async () => {
        mock.current.enqueue({ error: dbError });
        await expect(productRepository.create({} as never)).rejects.toBe(dbError);
    });

    it('list aplica todos los filtros y sanea la búsqueda', async () => {
        const [b] = mock.current.enqueue({ data: [{ id_producto: 'p1' }], count: 1 });
        const result = await productRepository.list({
            page: 3, limit: 10, onlyActive: true, categoryId: 'c1', search: ' a,b_% ',
        });

        expect(callsOf(b!, 'range')).toEqual([[20, 29]]);
        expect(callsOf(b!, 'eq')).toEqual([['estado', true], ['id_categoria', 'c1']]);
        expect(callsOf(b!, 'or')).toEqual([['nombre.ilike.%a b\\_\\%%,codigo_sku.ilike.%a b\\_\\%%']]);
        expect(result).toEqual({ data: [{ id_producto: 'p1' }], page: 3, limit: 10, total: 1 });
    });

    it('list sin filtros y con data/count nulos', async () => {
        const [b] = mock.current.enqueue({ data: null, count: null });
        const result = await productRepository.list({ page: 1, limit: 20 });
        expect(callsOf(b!, 'eq')).toEqual([]);
        expect(callsOf(b!, 'or')).toEqual([]);
        expect(result).toEqual({ data: [], page: 1, limit: 20, total: 0 });
    });

    it('list lanza el error', async () => {
        mock.current.enqueue({ error: dbError });
        await expect(productRepository.list({ page: 1, limit: 20 })).rejects.toBe(dbError);
    });

    it('getById devuelve el producto o null', async () => {
        const [b] = mock.current.enqueue({ data: { id_producto: 'p1' } });
        expect(await productRepository.getById('p1')).toEqual({ id_producto: 'p1' });
        expect(callsOf(b!, 'eq')).toEqual([['id_producto', 'p1']]);
        mock.current.enqueue({ data: null });
        expect(await productRepository.getById('x')).toBeNull();
    });

    it('getById lanza el error', async () => {
        mock.current.enqueue({ error: dbError });
        await expect(productRepository.getById('p1')).rejects.toBe(dbError);
    });

    it('update aplica cambios por id', async () => {
        const [b] = mock.current.enqueue({ data: { id_producto: 'p1', estado: false } });
        expect(await productRepository.update('p1', { estado: false })).toEqual({ id_producto: 'p1', estado: false });
        expect(callsOf(b!, 'update')).toEqual([[{ estado: false }]]);
        expect(callsOf(b!, 'eq')).toEqual([['id_producto', 'p1']]);
    });

    it('update lanza el error', async () => {
        mock.current.enqueue({ error: dbError });
        await expect(productRepository.update('p1', {})).rejects.toBe(dbError);
    });
});

describe('movementRepository', () => {
    it('register llama al RPC con observacion o null', async () => {
        mock.current.enqueue({ data: { id_movimiento: 'm1' } });
        const result = await movementRepository.register(
            { id_producto: 'p1', tipo_movimiento: 'ENTRADA', cantidad: 5 },
            'u1'
        );
        expect(mock.current.client.rpc).toHaveBeenCalledWith('fn_registrar_movimiento', {
            p_id_producto: 'p1', p_id_usuario: 'u1', p_tipo: 'ENTRADA', p_cantidad: 5, p_observacion: null,
        });
        expect(result).toEqual({ id_movimiento: 'm1' });

        mock.current.enqueue({ data: {} });
        await movementRepository.register(
            { id_producto: 'p1', tipo_movimiento: 'SALIDA', cantidad: 1, observacion: 'obs' },
            'u1'
        );
        expect(mock.current.client.rpc).toHaveBeenLastCalledWith(
            'fn_registrar_movimiento',
            expect.objectContaining({ p_observacion: 'obs', p_tipo: 'SALIDA' })
        );
    });

    it('register lanza el error', async () => {
        mock.current.enqueue({ error: { code: 'GL002' } });
        await expect(
            movementRepository.register({ id_producto: 'p', tipo_movimiento: 'SALIDA', cantidad: 1 }, 'u')
        ).rejects.toEqual({ code: 'GL002' });
    });

    it('getById devuelve el detalle o null', async () => {
        const [b] = mock.current.enqueue({ data: { id_movimiento: 'm1' } });
        expect(await movementRepository.getById('m1')).toEqual({ id_movimiento: 'm1' });
        expect(callsOf(b!, 'eq')).toEqual([['id_movimiento', 'm1']]);
        mock.current.enqueue({ data: null });
        expect(await movementRepository.getById('x')).toBeNull();
    });

    it('getById lanza el error', async () => {
        mock.current.enqueue({ error: dbError });
        await expect(movementRepository.getById('m1')).rejects.toBe(dbError);
    });

    it('list aplica filtros y rango de fechas', async () => {
        const [b] = mock.current.enqueue({ data: [{ id_movimiento: 'm1' }], count: 9 });
        const result = await movementRepository.list({
            page: 2, limit: 4, productId: 'p1', tipo: 'SALIDA', desde: '2026-01-01', hasta: '2026-01-31',
        });
        expect(callsOf(b!, 'range')).toEqual([[4, 7]]);
        expect(callsOf(b!, 'eq')).toEqual([['id_producto', 'p1'], ['tipo_movimiento', 'SALIDA']]);
        expect(callsOf(b!, 'gte')).toEqual([['fecha_movimiento', '2026-01-01T00:00:00']]);
        expect(callsOf(b!, 'lte')).toEqual([['fecha_movimiento', '2026-01-31T23:59:59.999']]);
        expect(result).toEqual({ data: [{ id_movimiento: 'm1' }], page: 2, limit: 4, total: 9 });
    });

    it('list sin filtros y con data/count nulos', async () => {
        const [b] = mock.current.enqueue({ data: null, count: null });
        const result = await movementRepository.list({ page: 1, limit: 20 });
        expect(b!.calls.map(([m]) => m)).not.toContain('eq');
        expect(result).toEqual({ data: [], page: 1, limit: 20, total: 0 });
    });

    it('list lanza el error', async () => {
        mock.current.enqueue({ error: dbError });
        await expect(movementRepository.list({ page: 1, limit: 20 })).rejects.toBe(dbError);
    });

    it('list con búsqueda solo de caracteres especiales devuelve una página vacía', async () => {
        const [main] = mock.current.enqueue({ data: null });
        const result = await movementRepository.list({ page: 1, limit: 20, q: ' ,()\\ ' });

        expect(result).toEqual({ data: [], page: 1, limit: 20, total: 0 });
        expect(mock.current.client.from).toHaveBeenCalledTimes(1);
        expect(callsOf(main!, 'in')).toEqual([]);
    });

    it('list propaga el error al buscar productos por texto', async () => {
        mock.current.enqueue({ data: [] }, { error: dbError });
        await expect(movementRepository.list({ page: 1, limit: 20, q: 'guante' })).rejects.toBe(dbError);
    });

    it('list devuelve vacío cuando la búsqueda no encuentra productos', async () => {
        const [main, products] = mock.current.enqueue({ data: [] }, { data: null });
        const result = await movementRepository.list({ page: 1, limit: 20, q: 'guante' });

        expect(callsOf(products!, 'or')).toEqual([['nombre.ilike.%guante%,codigo_sku.ilike.%guante%']]);
        expect(callsOf(products!, 'limit')).toEqual([[1000]]);
        expect(callsOf(main!, 'in')).toEqual([]);
        expect(result).toEqual({ data: [], page: 1, limit: 20, total: 0 });
    });

    it('list filtra los movimientos por los productos encontrados', async () => {
        const [main, products] = mock.current.enqueue(
            { data: [{ id_movimiento: 'm1' }], count: 1 },
            { data: [{ id_producto: 'p1' }, { id_producto: 'p2' }] }
        );
        const result = await movementRepository.list({ page: 1, limit: 20, q: '  guante  ' });

        expect(callsOf(products!, 'or')).toEqual([['nombre.ilike.%guante%,codigo_sku.ilike.%guante%']]);
        expect(callsOf(main!, 'in')).toEqual([['id_producto', ['p1', 'p2']]]);
        expect(result).toEqual({ data: [{ id_movimiento: 'm1' }], page: 1, limit: 20, total: 1 });
    });

    it('listByProduct filtra por producto, fechas y limita', async () => {
        const [b] = mock.current.enqueue({ data: [{ id_movimiento: 'm1' }] });
        const result = await movementRepository.listByProduct('p1', {
            desde: '2026-02-01', hasta: '2026-02-28', limit: 50,
        });
        expect(callsOf(b!, 'eq')).toEqual([['id_producto', 'p1']]);
        expect(callsOf(b!, 'order').map((a) => a[0])).toEqual(['fecha_movimiento', 'id_movimiento']);
        expect(callsOf(b!, 'limit')).toEqual([[50]]);
        expect(callsOf(b!, 'gte')).toHaveLength(1);
        expect(callsOf(b!, 'lte')).toHaveLength(1);
        expect(result).toEqual([{ id_movimiento: 'm1' }]);
    });

    it('listByProduct sin fechas y con data nula devuelve []', async () => {
        const [b] = mock.current.enqueue({ data: null });
        expect(await movementRepository.listByProduct('p1', { limit: 5 })).toEqual([]);
        expect(callsOf(b!, 'gte')).toEqual([]);
        expect(callsOf(b!, 'lte')).toEqual([]);
    });

    it('listByProduct lanza el error', async () => {
        mock.current.enqueue({ error: dbError });
        await expect(movementRepository.listByProduct('p1', { limit: 5 })).rejects.toBe(dbError);
    });
});
