import { z } from 'zod';

/** Paginación por query string: ?page=1&limit=20 */
export const paginationSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const booleanQuery = z
    .enum(['true', 'false'])
    .transform((v) => v === 'true');

export const idParamSchema = z.uuid({ message: 'Identificador inválido' });
