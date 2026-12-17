import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import NotificationsView from '@/views/NotificationsView.vue';
import { app } from '@/stores/app';
import type { NotificationItem } from '@/types';
import { FetchMock, NO_CONTENT } from '../helpers/fetch-mock';
import { loginState, resetStore } from '../helpers/dom';

const U1 = 'dddddddd-dddd-4ddd-8ddd-00000000aa01';
const U2 = 'dddddddd-dddd-4ddd-8ddd-00000000aa02';
const NOW = new Date('2026-12-16T12:00:00Z');

function note(overrides: Partial<NotificationItem>): NotificationItem {
  return {
    id: U1,
    user_id: 'u',
    title: 'Título',
    message: 'Mensaje',
    category: 'stock',
    priority: 'normal',
    is_read: false,
    created_at: new Date(NOW.getTime() - 2 * 3600_000).toISOString(),
    ...overrides,
  };
}

let mock: FetchMock;

beforeEach(() => {
  resetStore();
  loginState('cliente');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  mock = new FetchMock().install().on('PATCH', /^\/api\/notificaciones\//, {}).on('POST', '/api/auth/logout', NO_CONTENT);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('NotificationsView (integration)', () => {
  it('shows an empty state and disables mark-all when there are no notifications', () => {
    const wrapper = mount(NotificationsView);
    expect(wrapper.text()).toContain('No hay notificaciones en esta categoría.');
    expect(wrapper.find('button[disabled]').text()).toContain('Marcar todas como leídas');
  });

  it('renders notifications with priority, category icon and relative time', () => {
    app.notifications = [
      note({ id: U1, title: 'Stock bajo', category: 'stock', priority: 'alta' }),
      note({ id: U2, title: 'Pedido listo', category: 'pedido', priority: 'media', is_read: true, created_at: new Date(NOW.getTime() - 3 * 86400_000).toISOString() }),
      note({ id: 'a', title: 'Recompra', category: 'recompra', priority: 'normal', created_at: NOW.toISOString() }),
      note({ id: 'b', title: 'Despacho', category: 'despacho', priority: 'normal' }),
      note({ id: 'c', title: 'Sistema', category: 'sistema', priority: 'normal' }),
    ];
    const wrapper = mount(NotificationsView);
    const cards = wrapper.findAll('.notif-card');
    expect(cards).toHaveLength(5);

    expect(cards[0]!.text()).toContain('Stock bajo');
    expect(cards[0]!.text()).toContain('Hace 2 h');
    expect(cards[0]!.text()).toContain('Prioridad alta');
    expect(cards[0]!.text()).toContain('Nueva');
    expect(cards[0]!.classes()).toContain('is-unread');
    expect(cards[0]!.find('.notif-icon').classes()).toContain('tone-red');
    expect(cards[0]!.find('.notif-icon i').classes()).toContain('pi-box');

    expect(cards[1]!.text()).toContain('Hace 3 d');
    expect(cards[1]!.text()).toContain('Prioridad media');
    expect(cards[1]!.text()).toContain('Leída');
    expect(cards[1]!.text()).not.toContain('Nueva');
    expect(cards[1]!.classes()).not.toContain('is-unread');
    expect(cards[1]!.find('.notif-icon').classes()).toContain('tone-amber');
    expect(cards[1]!.find('.notif-icon i').classes()).toContain('pi-shopping-cart');

    expect(cards[2]!.text()).toContain('Hace 1 h'); // never less than one hour
    expect(cards[2]!.text()).toContain('Informativa');
    expect(cards[2]!.find('.notif-icon').classes()).toContain('tone-ice');
    expect(cards[2]!.find('.notif-icon i').classes()).toContain('pi-refresh');
    expect(cards[3]!.find('.notif-icon i').classes()).toContain('pi-truck');
    expect(cards[4]!.find('.notif-icon i').classes()).toContain('pi-info-circle');
  });

  it('filters by category using the select buttons', async () => {
    app.notifications = [
      note({ id: U1, title: 'A', category: 'stock' }),
      note({ id: U2, title: 'B', category: 'pedido' }),
    ];
    const wrapper = mount(NotificationsView);
    const buttons = wrapper.findAll('.p-togglebutton');
    expect(buttons.map((b) => b.text())).toEqual(['Todas', 'Stock', 'Pedidos', 'Recompra', 'Sistema', 'Despacho']);

    await buttons[2]!.trigger('click');
    expect(wrapper.findAll('.notif-card')).toHaveLength(1);
    expect(wrapper.text()).toContain('B');

    await buttons[3]!.trigger('click');
    expect(wrapper.findAll('.notif-card')).toHaveLength(0);
    expect(wrapper.text()).toContain('No hay notificaciones en esta categoría.');

    await buttons[0]!.trigger('click');
    expect(wrapper.findAll('.notif-card')).toHaveLength(2);
  });

  it('marks a single notification as read and persists it', async () => {
    app.notifications = [note({ id: U1 })];
    const wrapper = mount(NotificationsView);
    await wrapper.find('.link-action').trigger('click');
    await flushPromises();

    expect(app.notifications[0]!.is_read).toBe(true);
    expect(mock.callsTo('PATCH', `/api/notificaciones/${U1}`)[0]!.body).toEqual({ estado_envio: 'LEIDA' });
    expect(wrapper.text()).toContain('Leída');
    expect(wrapper.find('.link-action').exists()).toBe(false);
  });

  it('marks every notification as read', async () => {
    app.notifications = [note({ id: U1 }), note({ id: U2 }), note({ id: 'local', is_read: true })];
    const wrapper = mount(NotificationsView);
    const markAll = wrapper.findAll('button').find((b) => b.text().includes('Marcar todas como leídas'))!;
    expect(markAll.attributes('disabled')).toBeUndefined();

    await markAll.trigger('click');
    await flushPromises();

    expect(app.notifications.every((n) => n.is_read)).toBe(true);
    expect(mock.callsTo('PATCH', /^\/api\/notificaciones\//)).toHaveLength(2);
    expect(wrapper.find('.notif-card.is-unread').exists()).toBe(false);
  });
});
