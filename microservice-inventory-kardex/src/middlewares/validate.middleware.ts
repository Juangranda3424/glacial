import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

/** Valida el body con el DTO; si falla, responde el manejador de errores */
export const validate = (schema: ZodType): RequestHandler => (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) return next(result.error);
    req.body = result.data;
    next();
};
