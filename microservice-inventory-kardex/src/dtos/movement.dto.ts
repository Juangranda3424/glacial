import { z } from 'zod';
import { paginationSchema } from './common.dto.js';

/** ENTRADA/AJUSTE_POSITIVO suman stock; SALIDA/AJUSTE_NEGATIVO restan */
export const MOVEMENT_TYPES = ['ENTRADA', 'SALIDA', 'AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO'] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export const createMovementSchema = z.strictObject({
    id_producto: z.uuid(),
    tipo_movimiento: z.enum(MOVEMENT_TYPES),
    cantidad: z.number().int().min(1).max(1_000_000),
    observacion: z.string().trim().max(200).nullable().optional(),
}).refine(
    (data) => {
        // Para ajustes, la observación es obligatoria y debe explicar la razón
        if (data.tipo_movimiento === 'AJUSTE_POSITIVO' || data.tipo_movimiento === 'AJUSTE_NEGATIVO') {
            return !!data.observacion && data.observacion.length > 0;
        }
        return true;
    },
    {
        message: 'Para movimientos de ajuste, se requiere una justificación obligatoria',
        path: ['observacion'],
    }
);

const dateOnly = z.iso.date();

export const listMovementsQuerySchema = paginationSchema.extend({
    productId: z.uuid().optional(),
    /** Búsqueda libre por nombre o SKU del producto */
    q: z.string().trim().max(100).optional(),
    tipo: z.enum(MOVEMENT_TYPES).optional(),
    desde: dateOnly.optional(),
    hasta: dateOnly.optional(),
});

export const kardexQuerySchema = z.object({
    desde: dateOnly.optional(),
    hasta: dateOnly.optional(),
    limit: z.coerce.number().int().min(1).max(1000).default(500),
});

export type CreateMovementInput = z.infer<typeof createMovementSchema>;
export type ListMovementsQuery = z.infer<typeof listMovementsQuerySchema>;
export type KardexQuery = z.infer<typeof kardexQuerySchema>;
