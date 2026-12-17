import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/createApp.js';

const FRONTEND_URL = 'http://localhost:5173';
const app = createApp({ frontendUrl: FRONTEND_URL });

describe('HTTP API (integration)', () => {
  it('GET /health returns 200 with status OK and an ISO timestamp', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body.status).toBe('OK');
    expect(new Date(response.body.timestamp).toISOString()).toBe(response.body.timestamp);
  });

  it('allows CORS requests from the configured frontend', async () => {
    const response = await request(app).get('/health').set('Origin', FRONTEND_URL);

    expect(response.headers['access-control-allow-origin']).toBe(FRONTEND_URL);
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });

  it('answers the CORS preflight with the allowed methods and headers', async () => {
    const response = await request(app)
      .options('/health')
      .set('Origin', FRONTEND_URL)
      .set('Access-Control-Request-Method', 'POST');

    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-methods']).toBe('GET,POST,PUT,DELETE,OPTIONS');
    expect(response.headers['access-control-allow-headers']).toBe('Content-Type,Authorization');
  });

  it('returns 404 for unknown routes', async () => {
    const response = await request(app).get('/does-not-exist');

    expect(response.status).toBe(404);
  });
});

describe('security headers (integration)', () => {
  it('does not expose the X-Powered-By header', async () => {
    const response = await request(app).get('/health');

    expect(response.headers['x-powered-by']).toBeUndefined();
  });
});
