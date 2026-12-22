import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/createApp.js';

describe('createApp', () => {
    it('crea una app con CORS y health endpoint', async () => {
        const app = createApp({ frontendUrl: 'http://localhost:5173' });

        const res = await request(app).get('/health');

        expect(res.status).toBe(200);
        expect(res.body.status).toBe('OK');
        expect(Date.parse(res.body.timestamp)).not.toBeNaN();
    });

    it('aplica CORS para el origen configurado', async () => {
        const app = createApp({ frontendUrl: 'http://localhost:5173' });

        const res = await request(app)
            .options('/health')
            .set('Origin', 'http://localhost:5173')
            .set('Access-Control-Request-Method', 'GET');

        expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
        expect(res.headers['access-control-allow-credentials']).toBe('true');
    });

    it('parsea JSON en el body', async () => {
        const app = createApp({ frontendUrl: 'http://localhost:5173' });
        app.post('/echo', (req, res) => {
            res.json(req.body);
        });

        const res = await request(app).post('/echo').send({ ok: true });

        expect(res.status).toBe(200);
        expect(res.body).toEqual({ ok: true });
    });
});
