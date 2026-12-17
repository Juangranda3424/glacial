import fs from 'node:fs';
import jwt from 'jsonwebtoken';
import type { Product } from '../src/models/inventory.model.js';

/** Firma un token con la llave privada efímera de test/setup.ts */
export const signTestToken = (
    overrides: Partial<{
        sub: string;
        user: string;
        roles: string[];
        type: 'access' | 'refresh';
    }> = {}
): string => {
    const privateKey = fs.readFileSync(process.env['TEST_PRIVATE_KEY_PATH']!, 'utf-8');
    const payload = {
        sub: '11111111-1111-1111-1111-111111111111',
        name: 'Ana Pérez',
        user: 'ana',
        roles: ['ADMIN'],
        type: 'access',
        ...overrides,
    };
    return jwt.sign(payload, privateKey, { algorithm: 'RS256', expiresIn: '5m' });
};

export const buildProduct = (overrides: Partial<Product> = {}): Product => ({
    id_producto: '33333333-3333-3333-3333-333333333333',
    id_categoria: '44444444-4444-4444-4444-444444444444',
    codigo_sku: 'SKU-001',
    nombre: 'Guante térmico',
    precio_unitario: 12.5,
    stock_actual: 6,
    punto_reorden: 2,
    clasificacion_abc: 'A',
    url_modelo_3d: null,
    estado: true,
    ...overrides,
});
