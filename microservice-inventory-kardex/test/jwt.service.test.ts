import fs from 'node:fs';
import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { verifyAccessToken } from '../src/services/jwt.service.js';
import { HttpError } from '../src/errors/http.error.js';
import { signTestToken } from './fixtures.js';

describe('jwt.service (solo verificación)', () => {
    it('acepta un access token firmado con la llave privada compartida', () => {
        const payload = verifyAccessToken(signTestToken());

        expect(payload).toMatchObject({
            sub: '11111111-1111-1111-1111-111111111111',
            user: 'ana',
            roles: ['ADMIN'],
            type: 'access',
        });
    });

    it('rechaza un refresh token', () => {
        const token = signTestToken({ type: 'refresh' });

        try {
            verifyAccessToken(token);
            throw new Error('Debió lanzar');
        } catch (err) {
            expect(err).toBeInstanceOf(HttpError);
            expect((err as HttpError).status).toBe(401);
            expect((err as HttpError).message).toBe('Token inválido');
        }
    });

    it('rechaza tokens con la firma manipulada', () => {
        const token = signTestToken();
        const tampered = `${token.slice(0, -5)}xxxxx`;

        expect(() => verifyAccessToken(tampered)).toThrow();
    });

    it('rechaza texto que no es un JWT', () => {
        expect(() => verifyAccessToken('abc.def.ghi')).toThrow();
    });

    it('rechaza un token vencido', () => {
        const privateKey = fs.readFileSync(process.env['TEST_PRIVATE_KEY_PATH']!, 'utf-8');
        const expired = jwt.sign(
            { sub: 'x', user: 'x', roles: [], type: 'access' },
            privateKey,
            { algorithm: 'RS256', expiresIn: '-1s' }
        );

        expect(() => verifyAccessToken(expired)).toThrow();
    });
});
