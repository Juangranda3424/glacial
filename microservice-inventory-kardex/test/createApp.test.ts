import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/createApp.js';

describe('createApp', () => {
    it('crea la app con health y CORS configurado', async () => {
        const app = createApp({ frontendUrl: 'http://localhost:5173' });

        const res = await request(app)
            .get('/health')
            .set('Origin', 'http://localhost:5173');

        expect(res.status).toBe(200);
        expect(res.body.status).toBe('OK');
        expect(typeof res.body.timestamp).toBe('string');
        expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
        expect(res.headers['x-powered-by']).toBeUndefined();
    });
});
