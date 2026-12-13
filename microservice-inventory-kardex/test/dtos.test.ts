import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
    createProductSchema,
    listProductsQuerySchema,
    updateProductSchema,
} from '../src/dtos/product.dto.js';
import { createMovementSchema, kardexQuerySchema } from '../src/dtos/movement.dto.js';
import { booleanQuery, idParamSchema, paginationSchema } from '../src/dtos/common.dto.js';

const uuid = '44444444-4444-4444-8444-444444444444';

describe('product.dto', () => {
    it('aplica los valores por defecto de stock y punto de reorden', () => {
        const parsed = createProductSchema.parse({
            id_categoria: uuid,
            codigo_sku: 'SKU-1',
            nombre: 'Guante',
            precio_unitario: 10,
        });

        expect(parsed.stock_inicial).toBe(0);
        expect(parsed.punto_reorden).toBe(0);
    });

    it('rechaza campos desconocidos (strictObject)', () => {
        const result = createProductSchema.safeParse({
            id_categoria: uuid,
            codigo_sku: 'SKU-1',
            nombre: 'Guante',
            precio_unitario: 10,
            stock_actual: 99,
        });

        expect(result.success).toBe(false);
    });

    it('rechaza precios negativos y uuid inválidos', () => {
        expect(
            createProductSchema.safeParse({
                id_categoria: uuid,
                codigo_sku: 'SKU-1',
                nombre: 'Guante',
                precio_unitario: -1,
            }).success
        ).toBe(false);

        expect(
            createProductSchema.safeParse({
                id_categoria: 'no-es-uuid',
                codigo_sku: 'SKU-1',
                nombre: 'Guante',
                precio_unitario: 1,
            }).success
        ).toBe(false);
    });

    it('no permite editar el stock desde el update', () => {
        expect(updateProductSchema.safeParse({ stock_actual: 10 }).success).toBe(false);
    });

    it('convierte onlyActive del query string', () => {
        const parsed = listProductsQuerySchema.parse({ onlyActive: 'true' });

        expect(parsed.onlyActive).toBe(true);
        expect(parsed.page).toBe(1);
        expect(parsed.limit).toBe(20);
    });
});

describe('movement.dto', () => {
    it('rechaza cantidad 0 y tipos desconocidos', () => {
        expect(
            createMovementSchema.safeParse({
                id_producto: uuid,
                tipo_movimiento: 'ENTRADA',
                cantidad: 0,
            }).success
        ).toBe(false);

        expect(
            createMovementSchema.safeParse({
                id_producto: uuid,
                tipo_movimiento: 'OTRO',
                cantidad: 1,
            }).success
        ).toBe(false);
    });

    it('acepta los cuatro tipos de movimiento', () => {
        for (const tipo of ['ENTRADA', 'SALIDA', 'AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO'] as const) {
            expect(
                createMovementSchema.safeParse({ id_producto: uuid, tipo_movimiento: tipo, cantidad: 1 })
                    .success
            ).toBe(true);
        }
    });

    it('el kardex usa limit 500 por defecto y convierte strings', () => {
        expect(kardexQuerySchema.parse({}).limit).toBe(500);
        expect(kardexQuerySchema.parse({ limit: '10' }).limit).toBe(10);
        expect(kardexQuerySchema.safeParse({ limit: '1001' }).success).toBe(false);
    });

    it('valida las fechas en formato ISO (YYYY-MM-DD)', () => {
        expect(kardexQuerySchema.safeParse({ desde: '2026-01-01' }).success).toBe(true);
        expect(kardexQuerySchema.safeParse({ desde: '01/01/2026' }).success).toBe(false);
    });
});

describe('common.dto', () => {
    it('booleanQuery convierte el string del query', () => {
        expect(booleanQuery.parse('true')).toBe(true);
        expect(booleanQuery.parse('false')).toBe(false);
        expect(booleanQuery.safeParse('1').success).toBe(false);
    });

    it('paginationSchema aplica defaults y límites', () => {
        expect(paginationSchema.parse({})).toEqual({ page: 1, limit: 20 });
        expect(paginationSchema.safeParse({ limit: '101' }).success).toBe(false);
        expect(paginationSchema.parse({ page: '3', limit: '50' })).toEqual({ page: 3, limit: 50 });
    });

    it('idParamSchema valida UUIDs', () => {
        expect(idParamSchema.safeParse(uuid).success).toBe(true);
        expect(idParamSchema.safeParse('abc').success).toBe(false);
    });
});
