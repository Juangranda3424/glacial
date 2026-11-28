import type { CookieOptions, Request, Response } from 'express';
import * as authService from '../services/auth.service.js';
import { HttpError } from '../errors/http.error.js';

const cookieOptions: CookieOptions = {
    httpOnly: true,
    secure: process.env['NODE_ENV'] === 'production',
    sameSite: 'strict',
    path: '/api/auth',
};

const sendTokens = (
    res: Response,
    status: number,
    tokens: { accessToken: string; refreshToken: string }
) => {
    res.cookie('refreshToken', tokens.refreshToken, {
        ...cookieOptions,
        maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.status(status).json({ accessToken: tokens.accessToken });
};

export const register = async (req: Request, res: Response) => {
    sendTokens(res, 201, await authService.register(req.body as authService.RegisterInput));
};

export const login = async (req: Request, res: Response) => {
    const { username, password } = req.body as { username: string; password: string };
    sendTokens(res, 200, await authService.login(username, password));
};

export const refresh = async (req: Request, res: Response) => {
    const token: unknown = req.cookies?.['refreshToken'];
    if (typeof token !== 'string') throw new HttpError(401, 'Sesión no iniciada');
    res.json(await authService.refreshAccessToken(token));
};

export const logout = (_req: Request, res: Response) => {
    res.clearCookie('refreshToken', cookieOptions);
    res.status(204).end();
};
