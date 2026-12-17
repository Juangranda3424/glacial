import { vi } from 'vitest';

export const baseEnv = {
  URL_DOMAIN: 'http://localhost:5173',
  PRIVATE_KEY: 'test-private-key',
  PUBLIC_KEY: 'test-public-key',
  SUPABASE_URL: 'http://supabase.local',
  SUPABASE_URL_PUBLIC: 'http://public.supabase.local',
  SUPABASE_KEY: 'test-supabase-key'
};

export const stubBaseEnv = (overrides: Record<string, string | undefined> = {}): void => {
  for (const [name, value] of Object.entries({ ...baseEnv, ...overrides })) {
    vi.stubEnv(name, value);
  }
};
