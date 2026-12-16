import { beforeEach, describe, expect, it, vi } from 'vitest';
import { stubBaseEnv } from './setEnv.js';

vi.mock('dotenv', () => ({ default: { config: vi.fn() } }));

const loadConfig = async () => (await import('../src/config/index.js')).config;

describe('config (unit)', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('maps every environment variable into the config object', async () => {
    stubBaseEnv({ PORT_AUTH: '4000' });

    const config = await loadConfig();

    expect(config).toEqual({
      port: 4000,
      frontendUrl: 'http://localhost:5173',
      jwt: { privateKey: 'test-private-key', publicKey: 'test-public-key' },
      supabase: {
        url: 'http://supabase.local',
        publicUrl: 'http://public.supabase.local',
        key: 'test-supabase-key'
      }
    });
  });

  it('defaults the port to 3001 when PORT_AUTH is not set', async () => {
    stubBaseEnv({ PORT_AUTH: undefined });

    expect((await loadConfig()).port).toBe(3001);
  });

  it.each(['URL_DOMAIN', 'PRIVATE_KEY', 'PUBLIC_KEY', 'SUPABASE_URL', 'SUPABASE_URL_PUBLIC', 'SUPABASE_KEY'])(
    'throws when %s is missing',
    async (name) => {
      stubBaseEnv({ [name]: '' });

      await expect(loadConfig()).rejects.toThrow(`La variable ${name} no está configurada`);
    }
  );

  it('loads the .env file through dotenv', async () => {
    stubBaseEnv();
    const dotenv = (await import('dotenv')).default;

    await loadConfig();

    expect(dotenv.config).toHaveBeenCalledTimes(1);
  });
});
