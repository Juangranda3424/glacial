import { describe, expect, it } from 'vitest';
import { comparePassword, hashPassword } from '../src/services/hash.service.js';

describe('hash.service', () => {
    it('genera un hash bcrypt distinto de la contraseña', async () => {
        const hash = await hashPassword('ClaveSegura123');

        expect(hash).not.toBe('ClaveSegura123');
        expect(hash).toMatch(/^\$2[aby]\$/);
    });

    it('genera hashes distintos para la misma contraseña (salt aleatorio)', async () => {
        const [first, second] = await Promise.all([
            hashPassword('ClaveSegura123'),
            hashPassword('ClaveSegura123'),
        ]);

        expect(first).not.toBe(second);
    });

    it('valida la contraseña correcta', async () => {
        const hash = await hashPassword('ClaveSegura123');

        await expect(comparePassword('ClaveSegura123', hash)).resolves.toBe(true);
    });

    it('rechaza una contraseña incorrecta', async () => {
        const hash = await hashPassword('ClaveSegura123');

        await expect(comparePassword('OtraClave123', hash)).resolves.toBe(false);
    });
});
