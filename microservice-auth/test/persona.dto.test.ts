import { describe, expect, it } from 'vitest';
import { createPersonSchema, updatePersonSchema } from '../src/dtos/persona.dto.js';

describe('persona.dto', () => {
    it('rechaza una identificación de menos de 5 caracteres', () => {
        const result = createPersonSchema.safeParse({
            identificacion: '123',
            nombres: 'Ana',
            apellidos: 'Pérez',
        });

        expect(result.success).toBe(false);
    });

    it('acepta una persona válida', () => {
        const result = createPersonSchema.safeParse({
            identificacion: '1712345678',
            nombres: 'Ana',
            apellidos: 'Pérez',
            correo: 'ana@example.com',
        });

        expect(result.success).toBe(true);
    });

    it('permite actualizaciones parciales', () => {
        const result = updatePersonSchema.safeParse({ telefono: '0999999999' });

        expect(result.success).toBe(true);
    });

    it('rechaza campos desconocidos en la actualización', () => {
        const result = updatePersonSchema.safeParse({ id_persona: 'x' });

        expect(result.success).toBe(false);
    });
});
