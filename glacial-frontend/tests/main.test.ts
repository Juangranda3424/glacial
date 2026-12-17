import { describe, expect, it, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { Fail, FetchMock } from './helpers/fetch-mock';

describe('main entrypoint', () => {
  it('mounts the app into #app, installs PrimeVue and starts the session check', async () => {
    document.body.innerHTML = '<div id="app"></div>';
    const mock = new FetchMock().install().on('POST', '/api/auth/refresh', new Fail(401));

    await import('@/main');
    await vi.waitFor(() => expect(mock.callsTo('POST', '/api/auth/refresh')).toHaveLength(1));
    await flushPromises();

    const root = document.querySelector('#app')!;
    // Not logged in: the login view replaces the boot spinner.
    expect(root.querySelector('.auth-page')).not.toBeNull();
    expect(root.textContent).toContain('Helados System');
    // PrimeVue is configured: its components render with the PrimeVue classes.
    expect(root.querySelector('.p-button')).not.toBeNull();
  });
});
