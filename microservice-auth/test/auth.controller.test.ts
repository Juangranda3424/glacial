import { describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { login, logout, refresh, register } from '../src/controllers/auth.controller.js';
import * as authService from '../src/services/auth.service.js';
import { HttpError } from '../src/errors/http.error.js';

vi.mock('../src/services/auth.service.js', () => ({
    register: vi.fn(),
    login: vi.fn(),
    refreshAccessToken: vi.fn(),
}));

const buildRes = () => {
    const res = {
        cookie: vi.fn(),
        clearCookie: vi.fn(),
        status: vi.fn(),
        json: vi.fn(),
        end: vi.fn(),
    };
    res.status.mockReturnValue(res);
    res.json.mockReturnValue(res);
    return res;
};

const tokens = { accessToken: 'access-token', refreshToken: 'refresh-token' };

describe('auth.controller', () => {
    it('register responde 201 y guarda el refresh token en cookie httpOnly', async () => {
        vi.mocked(authService.register).mockResolvedValue(tokens);
        const res = buildRes();
        const req = { body: { username: 'ana' } } as unknown as Request;

        await register(req, res as unknown as Response);

        expect(authService.register).toHaveBeenCalledWith({ username: 'ana' });
        expect(res.cookie).toHaveBeenCalledWith(
            'refreshToken',
            'refresh-token',
            expect.objectContaining({
                httpOnly: true,
                sameSite: 'strict',
                path: '/api/auth',
                maxAge: expect.any(Number),
            })
        );
        expect(res.status).toHaveBeenCalledWith(201);
        expect(res.json).toHaveBeenCalledWith({ accessToken: 'access-token' });
    });

    it('login responde 200 con el access token', async () => {
        vi.mocked(authService.login).mockResolvedValue(tokens);
        const res = buildRes();
        const req = { body: { username: 'ana', password: 'ClaveSegura123' } } as unknown as Request;

        await login(req, res as unknown as Response);

        expect(authService.login).toHaveBeenCalledWith('ana', 'ClaveSegura123');
        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({ accessToken: 'access-token' });
    });

    it('refresh exige la cookie de sesión', async () => {
        const res = buildRes();
        const req = { cookies: {} } as unknown as Request;

        await expect(refresh(req, res as unknown as Response)).rejects.toMatchObject({
            status: 401,
            message: 'Sesión no iniciada',
        });
    });

    it('refresh devuelve un access token nuevo', async () => {
        vi.mocked(authService.refreshAccessToken).mockResolvedValue({
            accessToken: 'nuevo-access',
        });
        const res = buildRes();
        const req = { cookies: { refreshToken: 'refresh-token' } } as unknown as Request;

        await refresh(req, res as unknown as Response);

        expect(authService.refreshAccessToken).toHaveBeenCalledWith('refresh-token');
        expect(res.json).toHaveBeenCalledWith({ accessToken: 'nuevo-access' });
    });

    it('rechaza refresh cuando la cookie no es string', async () => {
        const res = buildRes();
        const req = { cookies: { refreshToken: 123 } } as unknown as Request;

        await expect(refresh(req, res as unknown as Response)).rejects.toBeInstanceOf(HttpError);
    });

    it('logout limpia la cookie y responde 204', () => {
        const res = buildRes();

        logout({} as Request, res as unknown as Response);

        expect(res.clearCookie).toHaveBeenCalledWith(
            'refreshToken',
            expect.objectContaining({ path: '/api/auth' })
        );
        expect(res.status).toHaveBeenCalledWith(204);
        expect(res.end).toHaveBeenCalled();
    });
});
