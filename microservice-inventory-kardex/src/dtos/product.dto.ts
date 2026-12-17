import { z } from 'zod';
import { booleanQuery, paginationSchema } from './common.dto.js';

const price = z.number().min(0).max(99_999_999.99);

export const createProductSchema = z.strictObject({
    id_categoria: z.uuid(),
    codigo_sku: z.string().trim().min(1).max(30),
    nombre: z.string().trim().min(1).max(100),
    precio_unitario: price,
    punto_reorden: z.number().int().min(0).default(0),
    clasificacion_abc: z.enum(['A', 'B', 'C']).nullable().optional(),
    url_modelo_3d: z.url().max(255).nullable().optional(),
    /** Si es > 0 se registra un movimiento ENTRADA "Stock inicial" en el kardex */
    stock_inicial: z.number().int().min(0).default(0),
});

/** El stock NO se edita aquí: solo cambia con movimientos (así el kardex siempre cuadra) */
export const updateProductSchema = z.strictObject({
    id_categoria: z.uuid().optional(),
    codigo_sku: z.string().trim().min(1).max(30).optional(),
    nombre: z.string().trim().min(1).max(100).optional(),
    precio_unitario: price.optional(),
    punto_reorden: z.number().int().min(0).optional(),
    clasificacion_abc: z.enum(['A', 'B', 'C']).nullable().optional(),
    url_modelo_3d: z.url().max(255).nullable().optional(),
    estado: z.boolean().optional(),
});

export const listProductsQuerySchema = paginationSchema.extend({
    search: z.string().trim().max(100).optional(),
    categoryId: z.uuid().optional(),
    onlyActive: booleanQuery.optional(),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;
