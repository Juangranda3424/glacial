import { describe, expect, it } from 'vitest';
import {
    generateAccessToken,
    generateRefreshToken,
    verifyAccessToken,
    verifyRefreshToken,
} from '../src/services/jwt.service.js';
import { HttpError } from '../src/errors/http.error.js';
import { buildProfile } from './fixtures.js';

describe('jwt.service', () => {
    it('firma un access token con los datos del usuario', () => {
        const profile = buildProfile([
            { estado: true, nombre: 'ADMIN', rolEstado: true },
            { estado: false, nombre: 'VENDEDOR', rolEstado: true },
            { estado: true, nombre: 'CLIENTE', rolEstado: false },
        ]);

        const payload = verifyAccessToken(generateAccessToken(profile));

        expect(payload).toMatchObject({
            sub: profile.id_usuario,
            name: 'Ana Pérez',
            user: 'ana',
            roles: ['ADMIN'],
            type: 'access',
        });
    });

    it('firma un refresh token con type refresh', () => {
        const payload = verifyRefreshToken(generateRefreshToken(buildProfile()));

        expect(payload.type).toBe('refresh');
        expect(payload.sub).toBe('11111111-1111-1111-1111-111111111111');
    });

    it('rechaza un refresh token cuando se espera un access token', () => {
        const refresh = generateRefreshToken(buildProfile());

        expect(() => verifyAccessToken(refresh)).toThrowError(HttpError);
        try {
            verifyAccessToken(refresh);
        } catch (err) {
            expect((err as HttpError).status).toBe(401);
            expect((err as HttpError).message).toBe('Token inválido');
        }
    });

    it('rechaza un access token cuando se espera un refresh token', () => {
        const access = generateAccessToken(buildProfile());

        expect(() => verifyRefreshToken(access)).toThrowError(HttpError);
    });

    it('rechaza un token con firma inválida', () => {
        const access = generateAccessToken(buildProfile());
        const tampered = `${access.slice(0, -3)}abc`;

        expect(() => verifyAccessToken(tampered)).toThrow();
    });

    it('rechaza un token que no es JWT', () => {
        expect(() => verifyAccessToken('no-es-un-token')).toThrow();
    });
});
