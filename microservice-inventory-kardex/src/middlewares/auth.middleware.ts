import type { RequestHandler, Response } from 'express';
import { verifyAccessToken, type TokenPayload } from '../services/jwt.service.js';
import { HttpError } from '../errors/http.error.js';
import { logAccessDenied } from '../services/audit.service.js';

/** Roles del sistema (ver seed de la tabla ROL) */
export const ROLES = {
    ADMIN: 'ADMIN',
    BODEGUERO: 'BODEGUERO',
    VENDEDOR: 'VENDEDOR',
    CLIENTE: 'CLIENTE',
} as const;

/** Exige el header: Authorization: Bearer <accessToken> */
export const authenticate: RequestHandler = (req, res, next) => {
    const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) {
        void logAccessDenied({
            status: 401,
            reason: 'Token requerido',
            method: req.method,
            path: req.originalUrl,
            ip: req.ip ?? null,
        });
        return next(new HttpError(401, 'Token requerido'));
    }
    try {
        res.locals['auth'] = verifyAccessToken(token);
        next();
    } catch (err) {
        void logAccessDenied({
            status: 401,
            reason: 'Token inválido o vencido',
            method: req.method,
            path: req.originalUrl,
            ip: req.ip ?? null,
        });
        next(err);
    }
};

/** Deja pasar solo si el usuario tiene alguno de los roles indicados */
export const authorize = (...allowed: string[]): RequestHandler => (req, res, next) => {
    const auth = res.locals['auth'] as TokenPayload | undefined;
    if (!auth?.roles.some((role) => allowed.includes(role))) {
        void logAccessDenied({
            status: 403,
            reason: `Se requiere uno de los roles: ${allowed.join(', ')}`,
            method: req.method,
            path: req.originalUrl,
            ip: req.ip ?? null,
            userId: auth?.sub ?? null,
        });
        return next(new HttpError(403, 'No tienes permiso'));
    }
    next();
};

export const currentUser = (res: Response) => res.locals['auth'] as TokenPayload;

export const isStaff = (res: Response) =>
    currentUser(res).roles.some((r) => r === ROLES.ADMIN || r === ROLES.BODEGUERO);
