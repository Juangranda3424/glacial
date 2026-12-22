import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import type { Application } from 'express';

vi.mock('../src/config/supabase.js', async () => {
    const m = await import('./supabase.mock.js');
    return { supabase: m.fakeSupabase };
});

let app: Application;
const originalDisableRateLimit = process.env['DISABLE_RATE_LIMIT'];

beforeAll(async () => {
    process.env['DISABLE_RATE_LIMIT'] = 'false';
    vi.resetModules();

    vi.spyOn(express.application, 'listen').mockImplementation((function (
        this: Application,
        ...args: unknown[]
    ) {
        app = this;
        const cb = args.find((a) => typeof a === 'function') as (() => void) | undefined;
        const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
        cb?.();
        logSpy.mockRestore();
        return {} as never;
    }) as never);

    await import('../src/app.js');
});

afterAll(() => {
    if (originalDisableRateLimit === undefined) {
        delete process.env['DISABLE_RATE_LIMIT'];
    } else {
        process.env['DISABLE_RATE_LIMIT'] = originalDisableRateLimit;
    }
});

describe('app con rate limit habilitado', () => {
    it('monta la app y responde health', async () => {
        const res = await request(app).get('/health');

        expect(res.status).toBe(200);
        expect(res.body.status).toBe('OK');
    });

    it('ejecuta el skip del authRateLimiter para métodos no POST', async () => {
        // El skip retorna true cuando el método no es POST, por lo que no cuenta el rate limit.
        const res = await request(app).get('/api/auth/no-existe');

        expect([401, 404]).toContain(res.status);
    });
});
