import { describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { authenticate, authorize } from '../src/middlewares/auth.middleware.js';
import { errorHandler } from '../src/middlewares/error.middleware.js';
import { validate } from '../src/middlewares/validate.middleware.js';
import { HttpError } from '../src/errors/http.error.js';
import { generateAccessToken } from '../src/services/jwt.service.js';
import type { TokenPayload } from '../src/services/jwt.service.js';
import { buildProfile } from './fixtures.js';

const buildRes = (locals: Record<string, unknown> = {}) => {
    const res = {
        locals,
        status: vi.fn(),
        json: vi.fn(),
        cookie: vi.fn(),
        clearCookie: vi.fn(),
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
    it('rechaza cuando falta el header Authorization', () => {
        const next = vi.fn() as unknown as NextFunction;
        const res = buildRes();

        authenticate(reqWith(), res as unknown as Response, next);

        const error = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![0] as HttpError;
        expect(error).toBeInstanceOf(HttpError);
        expect(error.status).toBe(401);
        expect(error.message).toBe('Token requerido');
    });

    it('rechaza un esquema distinto de Bearer', () => {
        const next = vi.fn() as unknown as NextFunction;

        authenticate(
            reqWith('Basic abc'),
            buildRes() as unknown as Response,
            next
        );

        expect((next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![0].status).toBe(401);
    });

    it('guarda el payload en res.locals.auth con un token válido', () => {
        const next = vi.fn() as unknown as NextFunction;
        const res = buildRes();
        const token = generateAccessToken(buildProfile());

        authenticate(reqWith(`Bearer ${token}`), res as unknown as Response, next);

        expect(next).toHaveBeenCalledWith();
        const auth = res.locals['auth'] as TokenPayload;
        expect(auth.sub).toBe('11111111-1111-1111-1111-111111111111');
        expect(auth.roles).toEqual(['ADMIN']);
    });

    it('propaga el error de un token inválido', () => {
        const next = vi.fn() as unknown as NextFunction;

        authenticate(reqWith('Bearer token-malo'), buildRes() as unknown as Response, next);

        expect((next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![0]).toBeDefined();
    });
});

describe('authorize', () => {
    it('deja pasar si el usuario tiene alguno de los roles', () => {
        const res = buildRes({ auth: { roles: ['ADMIN'] } });
        const next = vi.fn() as unknown as NextFunction;

        authorize('ADMIN', 'VENDEDOR')(
            {} as Request,
            res as unknown as Response,
            next
        );

        expect(next).toHaveBeenCalledWith();
    });

    it('devuelve 403 si no tiene ninguno de los roles', () => {
        const res = buildRes({ auth: { roles: ['CLIENTE'] } });
        const next = vi.fn() as unknown as NextFunction;

        authorize('ADMIN')({} as Request, res as unknown as Response, next);

        const error = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![0] as HttpError;
        expect(error.status).toBe(403);
        expect(error.message).toBe('No tienes permiso');
    });

    it('devuelve 403 si no hay usuario autenticado', () => {
        const next = vi.fn() as unknown as NextFunction;

        authorize('ADMIN')({} as Request, buildRes() as unknown as Response, next);

        expect((next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![0].status).toBe(403);
    });
});

describe('validate', () => {
    const schema = z.object({ username: z.string().trim().min(3) });

    it('reemplaza el body por los datos ya normalizados', () => {
        const req = { body: { username: '  ana  ' } } as unknown as Request;
        const next = vi.fn();

        validate(schema)(
            req,
            buildRes() as unknown as Response,
            next
        );

        expect(next).toHaveBeenCalledWith();
        expect(req.body).toEqual({ username: 'ana' });
    });

    it('pasa el ZodError al manejador cuando el body es inválido', () => {
        const req = { body: { username: 'ab' } } as unknown as Request;
        const next = vi.fn();

        validate(schema)(req, buildRes() as unknown as Response, next);

        const error = next.mock.calls[0]![0];
        expect(error).toBeInstanceOf(z.ZodError);
    });
});

describe('errorHandler', () => {
    const run = (err: unknown) => {
        const res = buildRes();
        const next = vi.fn();
        errorHandler(
            err,
            {} as Request,
            res as unknown as Response,
            next as unknown as NextFunction
        );
        return res;
    };

    it('mapea ZodError a 400 con detalle por campo', () => {
        const parsed = z.object({ username: z.string().min(3) }).safeParse({ username: 'a' });
        const res = run(parsed.error);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({
            message: 'Datos inválidos',
            errors: [{ field: 'username', message: expect.any(String) }],
        });
    });

    it('usa el status del HttpError', () => {
        const res = run(new HttpError(404, 'Usuario no encontrado'));

        expect(res.status).toHaveBeenCalledWith(404);
        expect(res.json).toHaveBeenCalledWith({ message: 'Usuario no encontrado' });
    });

    it('mapea errores de JWT a 401', () => {
        const res = run(new jwt.JsonWebTokenError('firma inválida'));

        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({ message: 'Token inválido o vencido' });
    });

    it('mapea violación de unicidad (23505) a 409', () => {
        const res = run(Object.assign(new Error('dup'), { code: '23505' }));

        expect(res.status).toHaveBeenCalledWith(409);
    });

    it('mapea llaves foráneas o ids inválidos a 400', () => {
        expect(run(Object.assign(new Error('fk'), { code: '23503' })).status).toHaveBeenCalledWith(400);
        expect(run(Object.assign(new Error('cast'), { code: '22P02' })).status).toHaveBeenCalledWith(400);
    });

    it('mapea JSON mal formado a 400', () => {
        const res = run({ type: 'entity.parse.failed' });

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({ message: 'JSON mal formado' });
    });

    it('responde 500 y registra el error desconocido', () => {
        const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const res = run(new Error('boom'));

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({ message: 'Error interno del servidor' });
        expect(spy).toHaveBeenCalled();
    });
});
