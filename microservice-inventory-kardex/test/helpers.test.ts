import { describe, expect, it } from 'vitest';
import { endOfDay, pageRange, sanitizeSearch, startOfDay } from '../src/repositories/helpers.js';

describe('pageRange', () => {
    it('calcula el rango de la primera página', () => {
        expect(pageRange(1, 20)).toEqual([0, 19]);
    });

    it('calcula el rango de páginas siguientes', () => {
        expect(pageRange(3, 10)).toEqual([20, 29]);
    });
});

describe('sanitizeSearch', () => {
    it('elimina caracteres que rompen el filtro .or()', () => {
        expect(sanitizeSearch('guante, (térmico) "x" \\')).toBe('guante   térmico   x');
    });

    it('escapa comodines de LIKE', () => {
        expect(sanitizeSearch('50%_descuento')).toBe('50\\%\\_descuento');
    });

    it('recorta espacios sobrantes', () => {
        expect(sanitizeSearch('  guante  ')).toBe('guante');
    });
});

describe('límites del día', () => {
    it('construye el inicio y el fin del día sin zona horaria', () => {
        expect(startOfDay('2026-02-01')).toBe('2026-02-01T00:00:00');
        expect(endOfDay('2026-02-01')).toBe('2026-02-01T23:59:59.999');
    });
});
