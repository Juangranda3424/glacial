import { describe, expect, it, vi } from 'vitest';
import * as authService from '../src/services/auth.service.js';
import { userRepository } from '../src/repositories/user.repository.js';
import { HttpError } from '../src/errors/http.error.js';

const registerInput = {
    person: { identificacion: '1234567890', nombres: 'Ana', apellidos: 'Pérez' },
    username: 'ana',
    password: 'ClaveSegura123',
};

describe('auth.service errores HTTP', () => {
    it('login con credenciales inválidas responde 401', async () => {
        vi.spyOn(userRepository, 'verifyCredentials').mockResolvedValue(null);

        await expect(authService.login('ana', 'ClaveSegura123')).rejects.toMatchObject({
            status: 401,
            message: 'Credenciales inválidas',
        });
    });

    it('login de un usuario inactivo responde 401', async () => {
        vi.spyOn(userRepository, 'verifyCredentials').mockResolvedValue({
            id_usuario: 'user-1',
            id_persona: 'person-1',
            username: 'ana',
            estado: false,
            fecha_creacion: '2026-01-01T00:00:00.000Z',
        });

        await expect(authService.login('ana', 'ClaveSegura123')).rejects.toMatchObject({
            status: 401,
        });
    });

    it('registro duplicado responde 409', async () => {
        vi.spyOn(userRepository, 'usernameExists').mockResolvedValue(true);

        const error = await authService.register(registerInput).catch((err: unknown) => err);

        expect(error).toBeInstanceOf(HttpError);
        expect(error).toMatchObject({ status: 409 });
    });

    it('actualizar un usuario inexistente responde 404', async () => {
        vi.spyOn(userRepository, 'getById').mockResolvedValue(null);

        await expect(authService.updateProfileService('x', { estado: false })).rejects.toMatchObject({
            status: 404,
        });
    });
});
