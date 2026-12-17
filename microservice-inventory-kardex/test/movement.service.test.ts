import { describe, expect, it, vi } from 'vitest';
import { getKardex, getMovement, listMovements, registerMovement } from '../src/services/movement.service.js';
import { movementRepository } from '../src/repositories/movement.repository.js';
import { productRepository } from '../src/repositories/product.repository.js';
import { HttpError } from '../src/errors/http.error.js';
import { buildProduct } from './fixtures.js';
import type { MovementDetail } from '../src/models/inventory.model.js';

const buildMovement = (overrides: Partial<MovementDetail> = {}): MovementDetail => ({
    id_movimiento: '55555555-5555-5555-5555-555555555555',
    id_producto: '33333333-3333-3333-3333-333333333333',
    id_usuario_bodeguero: '66666666-6666-6666-6666-666666666666',
    tipo_movimiento: 'ENTRADA',
    cantidad: 10,
    stock_resultante: 10,
    observacion: null,
    fecha_movimiento: '2026-01-01T10:00:00',
    producto: { codigo_sku: 'SKU-001', nombre: 'Guante térmico' },
    bodeguero: { username: 'bodega' },
    ...overrides,
});

const query = { limit: 500 };

describe('getKardex', () => {
    it('falla si el producto no existe', async () => {
        vi.spyOn(productRepository, 'getById').mockResolvedValue(null);

        await expect(getKardex('no-existe', query)).rejects.toMatchObject({
            status: 404,
            message: 'Producto no encontrado',
        });
    });

    it('calcula entradas, salidas, saldo inicial y final', async () => {
        vi.spyOn(productRepository, 'getById').mockResolvedValue(buildProduct());
        vi.spyOn(movementRepository, 'listByProduct').mockResolvedValue([
            buildMovement({ id_movimiento: 'm1', tipo_movimiento: 'ENTRADA', cantidad: 10, stock_resultante: 10 }),
            buildMovement({
                id_movimiento: 'm2',
                tipo_movimiento: 'SALIDA',
                cantidad: 4,
                stock_resultante: 6,
                bodeguero: null,
            }),
            buildMovement({ id_movimiento: 'm3', tipo_movimiento: 'AJUSTE_NEGATIVO', cantidad: 1, stock_resultante: 5 }),
        ]);

        const result = await getKardex('33333333-3333-3333-3333-333333333333', { limit: 3 });

        expect(result.total_entradas).toBe(10);
        expect(result.total_salidas).toBe(5);
        expect(result.saldo_inicial).toBe(0);
        expect(result.saldo_final).toBe(5);
        expect(result.movimientos[0]).toMatchObject({ entrada: 10, salida: 0, saldo: 10 });
        expect(result.movimientos[1]).toMatchObject({ entrada: 0, salida: 4, saldo: 6, usuario: null });
        expect(result.movimientos[2]).toMatchObject({ entrada: 0, salida: 1, saldo: 5 });
        expect(result.truncado).toBe(true);
    });

    it('considera AJUSTE_POSITIVO como entrada', async () => {
        vi.spyOn(productRepository, 'getById').mockResolvedValue(buildProduct());
        vi.spyOn(movementRepository, 'listByProduct').mockResolvedValue([
            buildMovement({ tipo_movimiento: 'AJUSTE_POSITIVO', cantidad: 3, stock_resultante: 9 }),
        ]);

        const result = await getKardex('33333333-3333-3333-3333-333333333333', query);

        expect(result.total_entradas).toBe(3);
        expect(result.total_salidas).toBe(0);
        expect(result.truncado).toBe(false);
    });

    it('sin movimientos usa el stock actual como saldo inicial y final', async () => {
        vi.spyOn(productRepository, 'getById').mockResolvedValue(buildProduct({ stock_actual: 6 }));
        vi.spyOn(movementRepository, 'listByProduct').mockResolvedValue([]);

        const result = await getKardex('33333333-3333-3333-3333-333333333333', query);

        expect(result.movimientos).toEqual([]);
        expect(result.saldo_inicial).toBe(6);
        expect(result.saldo_final).toBe(6);
        expect(result.total_entradas).toBe(0);
        expect(result.total_salidas).toBe(0);
        expect(result.truncado).toBe(false);
    });

    it('devuelve el periodo y el producto consultado', async () => {
        vi.spyOn(productRepository, 'getById').mockResolvedValue(buildProduct());
        const listByProduct = vi.spyOn(movementRepository, 'listByProduct').mockResolvedValue([]);

        const result = await getKardex('33333333-3333-3333-3333-333333333333', {
            desde: '2026-01-01',
            hasta: '2026-01-31',
            limit: 100,
        });

        expect(result.periodo).toEqual({ desde: '2026-01-01', hasta: '2026-01-31' });
        expect(result.producto.codigo_sku).toBe('SKU-001');
        expect(listByProduct).toHaveBeenCalledWith('33333333-3333-3333-3333-333333333333', {
            desde: '2026-01-01',
            hasta: '2026-01-31',
            limit: 100,
        });
    });
});

describe('movement.service', () => {
    it('registra el movimiento con el usuario autenticado', async () => {
        const input = {
            id_producto: '33333333-3333-3333-3333-333333333333',
            tipo_movimiento: 'SALIDA' as const,
            cantidad: 2,
        };
        const register = vi.spyOn(movementRepository, 'register').mockResolvedValue(buildMovement());

        await registerMovement(input, 'user-1');

        expect(register).toHaveBeenCalledWith(input, 'user-1');
    });

    it('lista movimientos con los filtros recibidos', async () => {
        const filters = { page: 1, limit: 20, tipo: 'ENTRADA' as const };
        const list = vi
            .spyOn(movementRepository, 'list')
            .mockResolvedValue({ data: [], page: 1, limit: 20, total: 0 });

        await listMovements(filters);

        expect(list).toHaveBeenCalledWith(filters);
    });

    it('getMovement falla con 404 si no existe', async () => {
        vi.spyOn(movementRepository, 'getById').mockResolvedValue(null);

        await expect(getMovement('no-existe')).rejects.toBeInstanceOf(HttpError);
    });

    it('getMovement devuelve el movimiento con su detalle', async () => {
        const movement = buildMovement();
        vi.spyOn(movementRepository, 'getById').mockResolvedValue(movement);

        await expect(getMovement('m1')).resolves.toBe(movement);
    });
});
