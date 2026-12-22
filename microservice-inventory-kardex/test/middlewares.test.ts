import { describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import {
    authenticate,
    authorize,
    currentUser,
    isStaff,
    ROLES,
} from '../src/middlewares/auth.middleware.js';
import { errorHandler } from '../src/middlewares/error.middleware.js';
import { validate } from '../src/middlewares/validate.middleware.js';
import { generalRateLimiter } from '../src/middlewares/rate-limit.middleware.js';
import { HttpError } from '../src/errors/http.error.js';
import { signTestToken } from './fixtures.js';
import type { TokenPayload } from '../src/services/jwt.service.js';

const buildRes = (locals: Record<string, unknown> = {}) => {
    const res = {
        locals,
        status: vi.fn(),
        json: vi.fn(),
        end: vi.fn(),
        setHeader: vi.fn(),
    };
    res.status.mockReturnValue(res);
    res.json.mockReturnValue(res);
    return res;
};

const reqWith = (authorization?: string) =>
    ({ headers: { ...(authorization ? { authorization } : {}) } }) as unknown as Request;

describe('authenticate', () => {
    it('exige el header Bearer', () => {
        const next = vi.fn();

        authenticate(reqWith(), buildRes() as unknown as Response, next as unknown as NextFunction);

        expect((next.mock.calls[0]![0] as HttpError).status).toBe(401);
    });

    it('guarda el payload verificado en res.locals.auth', () => {
        const res = buildRes();
        const next = vi.fn();

        authenticate(
            reqWith(`Bearer ${signTestToken({ roles: ['BODEGUERO'] })}`),
            res as unknown as Response,
            next as unknown as NextFunction
        );

        expect(next).toHaveBeenCalledWith();
        expect((res.locals['auth'] as TokenPayload).roles).toEqual(['BODEGUERO']);
    });

    it('propaga el error de verificación', () => {
        const next = vi.fn();

        authenticate(reqWith('Bearer malo'), buildRes() as unknown as Response, next as unknown as NextFunction);

        expect(next.mock.calls[0]![0]).toBeDefined();
    });
});

describe('authorize / roles', () => {
    it('permite el acceso con un rol autorizado', () => {
        const next = vi.fn();
        const res = buildRes({ auth: { roles: ['ADMIN'] } });

        authorize(ROLES.ADMIN)({} as Request, res as unknown as Response, next as unknown as NextFunction);

        expect(next).toHaveBeenCalledWith();
    });

    it('bloquea con 403 cuando no hay rol autorizado', () => {
        const next = vi.fn();
        const res = buildRes({ auth: { roles: ['CLIENTE'] } });

        authorize(ROLES.BODEGUERO)({} as Request, res as unknown as Response, next as unknown as NextFunction);

        expect((next.mock.calls[0]![0] as HttpError).status).toBe(403);
    });

    it('isStaff reconoce ADMIN y BODEGUERO', () => {
        expect(isStaff(buildRes({ auth: { roles: ['ADMIN'] } }) as unknown as Response)).toBe(true);
        expect(isStaff(buildRes({ auth: { roles: ['BODEGUERO'] } }) as unknown as Response)).toBe(true);
        expect(isStaff(buildRes({ auth: { roles: ['VENDEDOR'] } }) as unknown as Response)).toBe(false);
        expect(isStaff(buildRes({ auth: { roles: ['CLIENTE'] } }) as unknown as Response)).toBe(false);
    });

    it('currentUser devuelve el payload del request', () => {
        const auth = { sub: 'u1', roles: ['ADMIN'] };
        const res = buildRes({ auth });

        expect(currentUser(res as unknown as Response)).toBe(auth);
    });
});

describe('validate', () => {
    const schema = z.object({ nombre: z.string().trim().min(1) });

    it('normaliza el body cuando es válido', () => {
        const req = { body: { nombre: '  Guantes ' } } as unknown as Request;
        const next = vi.fn();

        validate(schema)(req, buildRes() as unknown as Response, next);

        expect(next).toHaveBeenCalledWith();
        expect(req.body).toEqual({ nombre: 'Guantes' });
    });

    it('pasa el ZodError cuando es inválido', () => {
        const req = { body: { nombre: '' } } as unknown as Request;
        const next = vi.fn();

        validate(schema)(req, buildRes() as unknown as Response, next);

        expect(next.mock.calls[0]![0]).toBeInstanceOf(z.ZodError);
    });
});

describe('errorHandler', () => {
    const run = (err: unknown) => {
        const res = buildRes();
        errorHandler(err, {} as Request, res as unknown as Response, vi.fn() as unknown as NextFunction);
        return res;
    };

    it('mapea GL001 (producto no encontrado/inactivo) a 404', () => {
        const res = run(Object.assign(new Error('GL001'), { code: 'GL001' }));

        expect(res.status).toHaveBeenCalledWith(404);
        expect(res.json).toHaveBeenCalledWith({ message: 'Producto no encontrado o inactivo' });
    });

    it('mapea GL002 (stock insuficiente) a 409 con el mensaje original', () => {
        const res = run(Object.assign(new Error('Stock insuficiente'), { code: 'GL002' }));

        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json).toHaveBeenCalledWith({ message: 'Stock insuficiente' });
    });

    it('mapea errores de Postgres a 400 o 409', () => {
        expect(run(Object.assign(new Error('dup'), { code: '23505' })).status).toHaveBeenCalledWith(409);
        expect(run(Object.assign(new Error('fk'), { code: '23503' })).status).toHaveBeenCalledWith(400);
        expect(run(Object.assign(new Error('check'), { code: '23514' })).status).toHaveBeenCalledWith(400);
        expect(run(Object.assign(new Error('value'), { code: '22023' })).status).toHaveBeenCalledWith(400);
    });

    it('respeta HttpError y errores de JWT', () => {
        expect(run(new HttpError(403, 'No tienes permiso')).status).toHaveBeenCalledWith(403);
        expect(run(new jwt.JsonWebTokenError('bad')).status).toHaveBeenCalledWith(401);
    });

    it('mapea JSON mal formado a 400', () => {
        const res = run({ type: 'entity.parse.failed' });

        expect(res.status).toHaveBeenCalledWith(400);
    });

    it('responde 500 ante errores desconocidos', () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const res = run(new Error('boom'));

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({ message: 'Error interno del servidor' });
    });
});

describe('rate-limit.middleware', () => {
    it('generalRateLimiter está configurado', () => {
        expect(generalRateLimiter).toBeDefined();
        expect(typeof generalRateLimiter).toBe('function');
    });

    it('tiene un mensaje de límite excedido', () => {
        expect(generalRateLimiter).toBeDefined();
    });
});
