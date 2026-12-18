import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { tracker } from './helpers/three-mock';

vi.mock('three', async () => (await import('./helpers/three-mock')).threeMock);
vi.mock('three/examples/jsm/controls/OrbitControls.js', async () => ({
  OrbitControls: (await import('./helpers/three-mock')).FakeControls,
}));

import App from '@/App.vue';
import { app, initAuth } from '@/stores/app';
import type { NotificationItem } from '@/types';
import { FetchMock } from './helpers/fetch-mock';
import { mockBackend } from './helpers/fixtures';
import { loginState, resetStore } from './helpers/dom';

let mock: FetchMock;

beforeEach(() => {
  tracker.reset();
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  resetStore();
  mock = mockBackend('ADMIN').install();
});

function unread(count: number): NotificationItem[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `n-${i}`,
    user_id: 'u',
    title: `Aviso ${i}`,
    message: 'm',
    category: 'sistema' as const,
    priority: 'normal' as const,
    is_read: false,
    created_at: new Date().toISOString(),
  }));
}

function mountApp() {
  return mount(App, { attachTo: document.body });
}

describe('App (integration)', () => {
  it('shows the boot spinner until the session check finishes', () => {
    const wrapper = mountApp();
    expect(wrapper.find('.boot-screen').exists()).toBe(true);
    expect(wrapper.find('.app-shell').exists()).toBe(false);
  });

  it('shows the login screen when there is no session', () => {
    app.authReady = true;
    const wrapper = mountApp();
    expect(wrapper.find('.boot-screen').exists()).toBe(false);
    expect(wrapper.find('.auth-page').exists()).toBe(true);
  });

  it.each([
    ['bodeguero', 'Stock Total'],
    ['vendedor', 'Sugerencias de recompra'],
    ['gerente', 'Gerencia de Operaciones'],
    ['cliente', 'Catálogo 3D / RA'],
  ] as const)('renders the %s dashboard inside the app shell', async (role, marker) => {
    app.authReady = true;
    loginState(role, 'Ana Torres');
    const wrapper = mountApp();
    await flushPromises();

    expect(wrapper.find('.app-shell').exists()).toBe(true);
    expect(wrapper.find('.brand-title').text()).toBe('Helados System');
    expect(wrapper.find('.user-name').text()).toBe('Ana Torres');
    expect(wrapper.find('.main-content').text()).toContain(marker);
    expect(wrapper.find('.app-footer').text()).toContain('Distribuidora Don Willy');
    const tabs = wrapper.findAll('.nav-tabs .nav-tab');
    expect(tabs.map((t) => t.text())).toEqual(['Operación', 'Notificaciones']);
    expect(tabs[0]!.classes()).toContain('is-active');
  });

  it('navigates between the dashboard and notifications', async () => {
    app.authReady = true;
    loginState('cliente');
    app.notifications = unread(2);
    const wrapper = mountApp();
    await flushPromises();
    expect(wrapper.find('.nav-tabs .nav-count').text()).toBe('2');

    await wrapper.findAll('.nav-tabs .nav-tab')[1]!.trigger('click');
    expect(wrapper.find('.main-content').text()).toContain('Centro de avisos');
    expect(wrapper.findAll('.nav-tabs .nav-tab')[1]!.classes()).toContain('is-active');

    await wrapper.findAll('.nav-tabs .nav-tab')[0]!.trigger('click');
    expect(wrapper.find('.main-content').text()).toContain('Catálogo 3D / RA');
  });

  it('caps the unread badge at 9+ and hides it when everything is read', async () => {
    app.authReady = true;
    loginState('cliente');
    app.notifications = unread(12);
    const wrapper = mountApp();
    expect(wrapper.find('.nav-tabs .nav-count').text()).toBe('9+');

    app.notifications = [];
    await flushPromises();
    expect(wrapper.find('.nav-tabs .nav-count').exists()).toBe(false);
  });

  it('toggles the mobile menu and closes it after navigating', async () => {
    app.authReady = true;
    loginState('cliente');
    app.notifications = unread(1);
    const wrapper = mountApp();
    expect(wrapper.find('.mobile-nav').exists()).toBe(false);

    const toggle = wrapper.find('.mobile-nav-toggle button');
    expect(toggle.attributes('aria-label')).toBe('Abrir menú');
    await toggle.trigger('click');
    expect(wrapper.find('.mobile-nav').exists()).toBe(true);
    expect(wrapper.find('.mobile-nav-toggle button').attributes('aria-label')).toBe('Cerrar menú');
    expect(wrapper.find('.mobile-nav .nav-count').text()).toBe('1');

    await wrapper.findAll('.mobile-nav .nav-tab')[1]!.trigger('click');
    expect(wrapper.find('.mobile-nav').exists()).toBe(false);
    expect(wrapper.find('.main-content').text()).toContain('Centro de avisos');

    await wrapper.find('.mobile-nav-toggle button').trigger('click');
    await wrapper.find('.mobile-nav-toggle button').trigger('click');
    expect(wrapper.find('.mobile-nav').exists()).toBe(false);
  });

  it('boots from the refresh cookie and renders the manager dashboard', async () => {
    // Mock abc-rotation for GerenteView
    mock.on('GET', '/api/abc-rotation', {
      data: {
        productos: [],
        resumen: { A: 0, B: 0, C: 0 },
      },
    });
    // Mock roles for UsuariosCard
    mock.on('GET', '/api/roles', []);

    const wrapper = mountApp();
    expect(wrapper.find('.boot-screen').exists()).toBe(true);

    await initAuth();
    await flushPromises();

    expect(mock.callsTo('POST', '/api/auth/refresh')).toHaveLength(1);
    expect(wrapper.find('.boot-screen').exists()).toBe(false);
    expect(wrapper.find('.main-content').text()).toContain('Gerencia de Operaciones');
    expect(wrapper.find('.user-name').text()).toBe('ADMIN Prueba');
    // hydrated data reached the dashboard
    await vi.waitFor(() => expect(app.products.length).toBe(3));
  });

  it('usa el tablero por defecto cuando el rol no tiene navegación visible', async () => {
    app.authReady = true;
    app.session = { access_token: 'token' } as never;
    app.user = { id: 'u-1', username: 'ana' } as never;
    app.profile = {
      id: 'u-1',
      full_name: 'Ana Torres',
      email: 'ana@test.local',
      role: 'desconocido' as never,
      is_active: true,
    };

    const wrapper = mountApp();
    await flushPromises();

    expect(wrapper.find('.app-shell').exists()).toBe(true);
    expect(wrapper.findAll('.nav-tabs .nav-tab')).toHaveLength(0);
    expect(wrapper.find('.main-content').text()).toContain('Catálogo 3D / RA');
  });

  it('bodeguero puede abrir diálogos principales', async () => {
    app.authReady = true;
    loginState('bodeguero', 'Ana Torres');
    const wrapper = mountApp();
    await flushPromises();

    const clickBtn = async (label: string) => {
      const btn = wrapper.findAll('button').find((b) => b.text().includes(label));
      if (btn) { await btn.trigger('click'); await flushPromises(); }
    };

    await clickBtn('Movimiento');
    await clickBtn('Cancelar');
    await clickBtn('Reabastecer');
    await clickBtn('Cancelar');
    await clickBtn('Proveedores');
    await clickBtn('Cerrar');

    expect(wrapper.find('.main-content').text()).toContain('Stock Total');
  });
});
