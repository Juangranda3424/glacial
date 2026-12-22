import { describe, expect, it, vi } from 'vitest';
import { stubBaseEnv } from './setEnv.js';

const createClient = vi.fn(() => ({ client: 'supabase' }));
vi.mock('@supabase/supabase-js', () => ({ createClient }));
vi.mock('dotenv', () => ({ default: { config: vi.fn() } }));

describe('supabase client (unit)', () => {
  it('creates the client with the configured url and key', async () => {
    stubBaseEnv();

    const { supabase } = await import('../src/config/supabase.js');

    expect(createClient).toHaveBeenCalledWith('http://supabase.local', 'test-supabase-key');
    expect(supabase).toEqual({ client: 'supabase' });
  });
});
