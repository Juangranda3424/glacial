import type { RequestHandler } from 'express';
import { verifyAccessToken, type TokenPayload } from '../services/jwt.service.js';
import { HttpError } from '../errors/http.error.js';

/** Exige el header: Authorization: Bearer <accessToken> */
export const authenticate: RequestHandler = (req, res, next) => {
    const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) return next(new HttpError(401, 'Token requerido'));
    try {
        res.locals['auth'] = verifyAccessToken(token);
        next();
    } catch (err) {
        next(err);
    }
};

/** Deja pasar solo si el usuario tiene alguno de los roles indicados */
export const authorize = (...allowed: string[]): RequestHandler => (_req, res, next) => {
    const auth = res.locals['auth'] as TokenPayload | undefined;
    if (!auth?.roles.some((role) => allowed.includes(role))) {
        return next(new HttpError(403, 'No tienes permiso'));
    }
    next();
};
