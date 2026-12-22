import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const saved = { ...process.env };

beforeEach(() => {
    vi.resetModules();
});
afterEach(() => {
    process.env = { ...saved };
});

describe('config', () => {
    it('reads the environment and defaults the port to 3001', async () => {
        process.env['PORT_AUTH'] = '3001';
        const { config } = await import('../src/config/index.js');
        expect(config.port).toBe(3001);
        expect(config.frontendUrl).toBe('http://localhost:5173');
        expect(config.supabase).toEqual({
            url: 'https://test-project.supabase.co',
            publicUrl: 'https://test-project.supabase.co',
            key: 'test-secret-key',
        });
        expect(config.jwt.privateKey).toBe(process.env['PRIVATE_KEY']);
    });

    it('uses PORT_AUTH when set', async () => {
        process.env['PORT_AUTH'] = '4555';
        const { config } = await import('../src/config/index.js');
        expect(config.port).toBe(4555);
    });

    it('usa 3001 por defecto cuando PORT_AUTH no está definido', async () => {
        delete process.env['PORT_AUTH'];
        vi.doMock('dotenv', () => ({ default: { config: vi.fn() } }));
        const { config } = await import('../src/config/index.js');
        expect(config.port).toBe(3001);
    });

    it('throws naming the missing variable', async () => {
        delete process.env['SUPABASE_SECRET_KEY'];
        await expect(import('../src/config/index.js')).rejects.toThrow(
            'La variable SUPABASE_SECRET_KEY no está configurada'
        );
    });

    it('creates the supabase client from the config', async () => {
        const { supabase } = await import('../src/config/supabase.js');
        expect(typeof supabase.from).toBe('function');
    });
});
