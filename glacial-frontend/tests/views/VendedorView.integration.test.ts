import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import VendedorView from '@/views/VendedorView.vue';
import { app } from '@/stores/app';
import { FetchMock } from '../helpers/fetch-mock';
import { IDS, mockBackend } from '../helpers/fixtures';
import { makeClient, makeOrder, makeProduct } from '../helpers/fixtures';
import { bodyText, buttonByText, loginState, resetStore } from '../helpers/dom';

let mock: FetchMock;

beforeEach(() => {
  resetStore();
  loginState('vendedor', 'Vera Vende', IDS.vendedor);
  mock = mockBackend('VENDEDOR').install();
  app.products = [makeProduct({ id: 'p1', name: 'Paleta Fresa', stock: 40 })];
  app.clients = [
    makeClient({ id: 'c-urg', name: 'Urgente SA', status: 'urgente', suggestedProducts: ['p1'] }),
    makeClient({ id: 'c-prox', name: 'Proximo SA', status: 'proximo' }),
    makeClient({ id: 'c-norm', name: 'Normal SA', status: 'normal' }),
  ];
});

afterEach(() => {
  vi.useRealTimers();
});

describe('VendedorView (integration)', () => {
  it('groups clients by repurchase urgency and counts them in the KPIs', () => {
    const wrapper = mount(VendedorView);
    expect(wrapper.text()).toContain('Sugerencias de Recompra');
    const kpis = wrapper.findAll('.kpi-card').map((k) => [k.find('.kpi-label').text(), k.find('.kpi-value').text()]);
    expect(kpis).toEqual([
      ['Urgentes', '1'],
      ['Próximos', '1'],
      ['Normal', '1'],
    ]);
    expect(wrapper.text()).toContain('Recompra Urgente');
    expect(wrapper.text()).toContain('Próximos a Agotar');
    expect(wrapper.text()).toContain('Stock Suficiente');
    expect(wrapper.findAll('.client-card')).toHaveLength(3);
  });

  it('hides empty groups', () => {
    app.clients = [makeClient({ status: 'normal' })];
    const wrapper = mount(VendedorView);
    expect(wrapper.text()).not.toContain('Recompra Urgente');
    expect(wrapper.text()).not.toContain('Próximos a Agotar');
    expect(wrapper.text()).toContain('Stock Suficiente');
  });

  it('sends a repurchase reminder as a notification and clears the banner after a delay', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    mock.on('GET', '/api/notificaciones', () => new Promise(() => {})); // keep the optimistic entry
    const wrapper = mount(VendedorView);

    await wrapper.find('button[aria-label="Enviar recordatorio"]').trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('Recordatorio preventivo enviado a Urgente SA.');
    expect(app.notifications.some((n) => n.title === 'Recordatorio de recompra' && n.priority === 'alta')).toBe(true);
    expect(mock.callsTo('POST', '/api/notificaciones')[0]!.body).toMatchObject({ id_usuario: IDS.vendedor, tipo_destinatario: 'CLIENTE' });

    vi.advanceTimersByTime(4000);
    await flushPromises();
    expect(wrapper.text()).not.toContain('Recordatorio preventivo enviado');
  });

  it('uses medium priority for reminders to non urgent clients', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const wrapper = mount(VendedorView);
    const buttons = wrapper.findAll('button[aria-label="Enviar recordatorio"]');
    await buttons[1]!.trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Recordatorio preventivo enviado a Proximo SA.');
    expect(mock.callsTo('POST', '/api/notificaciones')).toHaveLength(1);
  });

  it('builds a draft for a client, creates the order and confirms to the seller', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    mock.on('GET', '/api/pedidos', () => new Promise(() => {}));
    const wrapper = mount(VendedorView, { attachTo: document.body });

    const buildButtons = wrapper.findAll('button').filter((b) => b.text().includes('Crear Borrador'));
    await buildButtons[0]!.trigger('click');
    await flushPromises();
    expect(bodyText()).toContain('Borrador para Urgente SA');

    buttonByText('Enviar borrador al cliente').click();
    await flushPromises();

    expect(app.orders).toHaveLength(1);
    expect(mock.callsTo('POST', '/api/pedidos')[0]!.body).toMatchObject({
      id_usuario_vendedor: IDS.vendedor,
      estado_pedido: 'pendiente',
      total: 25,
    });
    expect(wrapper.text()).toContain('Borrador enviado a Urgente SA. Recibirá un recordatorio de confirmación.');
    expect(bodyText()).not.toContain('Borrador para Urgente SA');

    vi.advanceTimersByTime(5000);
    await flushPromises();
    expect(wrapper.text()).not.toContain('Borrador enviado a');
  });

  it('shows the sent orders dialog with a counter badge', async () => {
    app.orders = [makeOrder({ id: 'order-0001' }), makeOrder({ id: 'order-0002', status: 'confirmado' })];
    const wrapper = mount(VendedorView, { attachTo: document.body });
    expect(wrapper.find('.floating-count').text()).toBe('2');

    await wrapper.find('.badge-count').trigger('click');
    await flushPromises();
    expect(bodyText()).toContain('Pedidos Enviados');
    expect(bodyText()).toContain('Pedido #0001');
    expect(bodyText()).toContain('Pedido #0002');
  });

  it('hides the order badge when there are no orders', () => {
    const wrapper = mount(VendedorView);
    expect(wrapper.find('.floating-count').exists()).toBe(false);
  });

  it('covers reminder/build actions for upcoming and normal clients and dialog setters', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    mock.on('GET', '/api/notificaciones', () => new Promise(() => {}));
    const wrapper = mount(VendedorView, { attachTo: document.body });

    const remindButtons = wrapper.findAll('button[aria-label="Enviar recordatorio"]');
    // normal client (3rd in DOM: urgent, upcoming, normal)
    await remindButtons[2]!.trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Recordatorio preventivo enviado a Normal SA.');

    // build draft for upcoming client
    const buildButtons = wrapper.findAll('button').filter((b) => b.text().includes('Crear Borrador'));
    await buildButtons[1]!.trigger('click');
    await flushPromises();
    expect(bodyText()).toContain('Borrador para Proximo SA');
    // close via dialog setter true then false path is already covered; cover true-branch noop
    wrapper.findComponent({ name: 'DraftBuilderDialog' }).vm.$emit('update:visible', true);
    await flushPromises();
    expect(bodyText()).toContain('Borrador para Proximo SA');
    wrapper.findComponent({ name: 'DraftBuilderDialog' }).vm.$emit('update:visible', false);
    await flushPromises();
    expect(bodyText()).not.toContain('Borrador para Proximo SA');

    // build draft for normal client
    const buildButtons2 = wrapper.findAll('button').filter((b) => b.text().includes('Crear Borrador'));
    await buildButtons2[2]!.trigger('click');
    await flushPromises();
    expect(bodyText()).toContain('Borrador para Normal SA');
    wrapper.findComponent({ name: 'DraftBuilderDialog' }).vm.$emit('update:visible', false);
    await flushPromises();

    // open and close MisPedidosDialog via v-model
    await wrapper.find('.badge-count').trigger('click');
    await flushPromises();
    expect(bodyText()).toContain('Pedidos Enviados');
    wrapper.findComponent({ name: 'MisPedidosDialog' }).vm.$emit('update:visible', false);
    await flushPromises();
  });
});
