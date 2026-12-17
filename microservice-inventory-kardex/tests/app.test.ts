import { describe, expect, it, vi } from 'vitest';
import { stubBaseEnv } from './setEnv.js';

const listen = vi.fn((_port: number, callback: () => void) => callback());
const createApp = vi.fn(() => ({ listen }));
vi.mock('../src/createApp.js', () => ({ createApp }));
vi.mock('dotenv', () => ({ default: { config: vi.fn() } }));

describe('app entrypoint (unit)', () => {
  it('builds the app with the frontend url and listens on the configured port', async () => {
    stubBaseEnv({ PORT_INVENTORY_KARDEX: '4100' });
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});

    await import('../src/app.js');

    expect(createApp).toHaveBeenCalledWith({ frontendUrl: 'http://localhost:5173' });
    expect(listen).toHaveBeenCalledWith(4100, expect.any(Function));
    expect(log).toHaveBeenCalledWith('Microservicio Inventory Kardex corriendo en http://localhost:4100');
  });
});
