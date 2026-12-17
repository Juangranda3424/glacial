import express from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { config as liveConfig } from '../src/config/index.js';

const ENV_KEYS = ['PORT_INVENTORY_KARDEX', 'URL_DOMAIN', 'PUBLIC_KEY', 'SUPABASE_URL', 'SUPABASE_URL_PUBLIC', 'SUPABASE_SECRET_KEY'];

describe('config', () => {
    const saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
    afterEach(() => {
        for (const k of ENV_KEYS) {
            if (saved[k] === undefined) delete process.env[k];
            else process.env[k] = saved[k];
        }
        vi.resetModules();
    });

    it('lee las variables y usa el puerto por defecto 3002', async () => {
        delete process.env['PORT_INVENTORY_KARDEX'];
        vi.resetModules();
        const { config } = await import('../src/config/index.js');
        expect(config.port).toBe(3002);
        expect(config.frontendUrl).toBe('http://localhost:5173');
        expect(config.supabase).toEqual({
            url: 'https://test-project.supabase.co',
            publicUrl: 'https://test-project.supabase.co',
            key: 'test-secret-key',
        });
        expect(config.jwt.publicKey).toBe(saved['PUBLIC_KEY']);
    });

    it('respeta PORT_INVENTORY_KARDEX', async () => {
        process.env['PORT_INVENTORY_KARDEX'] = '4555';
        vi.resetModules();
        const { config } = await import('../src/config/index.js');
        expect(config.port).toBe(4555);
    });

    it('port usa el valor definido o el puerto por defecto', () => {
        process.env['PORT_INVENTORY_KARDEX'] = '3999';
        expect(liveConfig.port).toBe(3999);
        delete process.env['PORT_INVENTORY_KARDEX'];
        expect(liveConfig.port).toBe(3002);
    });

    it('lanza si falta una variable obligatoria', async () => {
        delete process.env['SUPABASE_SECRET_KEY'];
        vi.resetModules();
        await expect(import('../src/config/index.js')).rejects.toThrow(
            'La variable SUPABASE_SECRET_KEY no está configurada'
        );
    });
});

describe('config/supabase', () => {
    it('crea el cliente con la url y la key configuradas', async () => {
        vi.resetModules();
        const createClient = vi.fn(() => ({ marker: 'client' }));
        vi.doMock('@supabase/supabase-js', () => ({ createClient }));
        const { supabase } = await import('../src/config/supabase.js');
        expect(createClient).toHaveBeenCalledWith('https://test-project.supabase.co', 'test-secret-key');
        expect(supabase).toEqual({ marker: 'client' });
        vi.doUnmock('@supabase/supabase-js');
        vi.resetModules();
    });
});

describe('app', () => {
    it('arranca el servidor en el puerto configurado y registra el log', async () => {
        vi.resetModules();
        const listen = vi.spyOn(express.application, 'listen').mockImplementation(function (this: unknown, ...args: unknown[]) {
            const cb = args.find((a) => typeof a === 'function') as (() => void) | undefined;
            cb?.();
            return {} as never;
        });
        const log = vi.spyOn(console, 'log').mockImplementation(() => {});

        await import('../src/app.js');

        expect(listen).toHaveBeenCalledWith(3002, expect.any(Function));
        expect(log).toHaveBeenCalledWith('Microservicio Inventory Kardex corriendo en http://localhost:3002');
    });
});
