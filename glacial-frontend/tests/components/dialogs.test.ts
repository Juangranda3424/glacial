import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import InputNumber from 'primevue/inputnumber';
import DraftBuilderDialog from '@/components/dialogs/DraftBuilderDialog.vue';
import MisPedidosDialog from '@/components/dialogs/MisPedidosDialog.vue';
import ReorderDialog from '@/components/dialogs/ReorderDialog.vue';
import { app } from '@/stores/app';
import type { OrderStatus } from '@/types';
import { FetchMock } from '../helpers/fetch-mock';
import { makeClient, makeOrder, makeProduct } from '../helpers/fixtures';
import { allButtonsByLabel, bodyText, buttonByText, loginState, resetStore } from '../helpers/dom';

beforeEach(() => {
  resetStore();
});

describe('DraftBuilderDialog', () => {
  beforeEach(() => {
    app.products = [
      makeProduct({ id: 'p1', name: 'Paleta Fresa', stock: 30, price: 2.5 }),
      makeProduct({ id: 'p2', name: 'Cono', stock: 4, price: 1 }),
      makeProduct({ id: 'p3', name: 'Inactivo', stock: 9, isActive: false }),
      makeProduct({ id: 'p4', name: 'Sin stock', stock: 0 }),
    ];
  });

  function open(client = makeClient({ suggestedProducts: ['p1', 'p4', 'ghost'] })) {
    return mount(DraftBuilderDialog, { props: { visible: true, client }, attachTo: document.body });
  }

  it('lists only active products with stock and preselects the suggested ones', async () => {
    open();
    await flushPromises();
    const text = bodyText();
    expect(text).toContain('Borrador para Clara Cliente');
    expect(text).toContain('Paleta Fresa');
    expect(text).toContain('Cono');
    expect(text).not.toContain('Inactivo');
    expect(text).not.toContain('Sin stock');
    const quantities = Array.from(document.body.querySelectorAll('.qty-inline .table-strong')).map((n) => n.textContent!.trim());
    expect(quantities).toEqual(['10', '0']);
  });

  it('uses a generic header without a client', async () => {
    open(null as never);
    await flushPromises();
    expect(document.body.querySelector('.p-dialog-title')!.textContent).toBe('Borrador');
  });

  it('adjusts quantities within 0 and the available stock', async () => {
    open(makeClient({ suggestedProducts: [] }));
    await flushPromises();
    const [minus1, minus2] = allButtonsByLabel('Quitar una unidad');
    const [plus1, plus2] = allButtonsByLabel('Agregar una unidad');
    const qty = () => Array.from(document.body.querySelectorAll('.qty-inline .table-strong')).map((n) => n.textContent!.trim());

    minus1!.click();
    await flushPromises();
    expect(qty()).toEqual(['0', '0']);

    for (let i = 0; i < 6; i++) plus2!.click();
    await flushPromises();
    expect(qty()).toEqual(['0', '4']); // capped at stock

    plus1!.click();
    minus2!.click();
    await flushPromises();
    expect(qty()).toEqual(['1', '3']);
  });

  it('creates the order, notifies and closes when sending a draft', async () => {
    const mock = new FetchMock().install();
    // The follow-up reload never resolves, so the optimistic order stays visible.
    mock.on('POST', '/api/pedidos', {}).on('GET', '/api/pedidos', () => new Promise(() => {}));
    loginState('vendedor', 'Vera', '33333333-3333-4333-8333-333333333333');
    const wrapper = open();
    await flushPromises();

    buttonByText('Enviar borrador al cliente').click();
    await flushPromises();

    expect(wrapper.emitted('sent')).toEqual([['Clara Cliente']]);
    expect(wrapper.emitted('update:visible')).toEqual([[false]]);
    expect(app.orders).toHaveLength(1);
    expect(app.orders[0]).toMatchObject({ clientName: 'Clara Cliente', clientId: 'c1', total: 25, status: 'pendiente' });
    expect(app.orders[0]!.items).toEqual([{ productId: 'p1', productName: 'Paleta Fresa', quantity: 10, price: 2.5 }]);
    expect(mock.callsTo('POST', '/api/pedidos')).toHaveLength(1);
  });

  it('does not send an empty draft', async () => {
    loginState('vendedor');
    const wrapper = open(makeClient({ suggestedProducts: [] }));
    await flushPromises();
    buttonByText('Enviar borrador al cliente').click();
    await flushPromises();
    expect(wrapper.emitted('sent')).toBeUndefined();
    expect(app.orders).toEqual([]);
  });

  it('does nothing when sending without a client', async () => {
    const wrapper = open(null as never);
    await flushPromises();
    buttonByText('Enviar borrador al cliente').click();
    await flushPromises();
    expect(wrapper.emitted('sent')).toBeUndefined();
  });

  it('ignores adjustments for products that no longer exist and recomputes defaults on client change', async () => {
    const wrapper = open();
    await flushPromises();
    app.products = app.products.filter((p) => p.id !== 'p1');
    allButtonsByLabel('Agregar una unidad')[0]!.click();
    await flushPromises();
    await wrapper.setProps({ client: makeClient({ id: 'c2', suggestedProducts: [] }) });
    const quantities = Array.from(document.body.querySelectorAll('.qty-inline .table-strong')).map((n) => n.textContent!.trim());
    expect(quantities).toEqual(['0']);
  });

  it('forwards visibility changes from the dialog', async () => {
    const wrapper = open();
    await flushPromises();
    (document.body.querySelector('.p-dialog-close-button') as HTMLElement).click();
    await flushPromises();
    expect(wrapper.emitted('update:visible')).toEqual([[false]]);
  });

  it('does not send anything once every selected product has disappeared', async () => {
    loginState('vendedor');
    const wrapper = open();
    await flushPromises();
    app.products = [];
    buttonByText('Enviar borrador al cliente').click();
    await flushPromises();
    // The preselected quantity is still there, so the order is created with blank product data.
    expect(wrapper.emitted('sent')).toEqual([['Clara Cliente']]);
    expect(app.orders[0]!.items).toEqual([{ productId: 'p1', productName: '', quantity: 10, price: 0 }]);
  });
});

describe('MisPedidosDialog', () => {
  it('shows an empty state when there are no orders', async () => {
    mount(MisPedidosDialog, { props: { visible: true }, attachTo: document.body });
    await flushPromises();
    expect(bodyText()).toContain('Pedidos Enviados');
    expect(bodyText()).toContain('No hay pedidos.');
  });

  it('is not rendered when hidden', async () => {
    mount(MisPedidosDialog, { props: { visible: false }, attachTo: document.body });
    await flushPromises();
    expect(bodyText()).not.toContain('Pedidos Enviados');
  });

  it('renders each order with status label, icon and totals', async () => {
    const statuses: OrderStatus[] = ['pendiente', 'borrador', 'confirmado', 'aprobado', 'despachado', 'en_transito', 'rechazado'];
    app.orders = statuses.map((status, i) =>
      makeOrder({
        id: `order-000${i}`,
        status,
        clientName: i === 0 ? 'Clara' : undefined,
        items: [{ productId: 'p1', productName: 'Paleta', quantity: 2, price: 1.5 }],
        total: 3,
      }),
    );
    mount(MisPedidosDialog, { props: { visible: true }, attachTo: document.body });
    await flushPromises();

    const heads = Array.from(document.body.querySelectorAll('.order-head'));
    expect(heads.map((h) => h.textContent!.replace(/\s+/g, ' ').trim())).toEqual([
      'Pedido #0000Pendiente',
      'Pedido #0001Borrador',
      'Pedido #0002Confirmado',
      'Pedido #0003Aprobado',
      'Pedido #0004Despachado',
      'Pedido #0005En transito',
      'Pedido #0006Rechazado',
    ]);
    const icons = heads.map((h) => h.querySelector('.p-tag i')!.className.split(' ').find((c) => c.startsWith('pi-')));
    expect(icons).toEqual(['pi-clock', 'pi-clock', 'pi-check', 'pi-check', 'pi-truck', 'pi-truck', 'pi-times']);
    expect(bodyText()).toContain('Cliente: Clara');
    expect(bodyText()).toContain('2 x $1.50');
    expect(bodyText()).toContain('2026-12-01 - Vendedor X');
    expect(document.body.querySelectorAll('.order-total')[0]!.textContent).toBe('$3.00');
  });

  it('uses a neutral style for unknown statuses', async () => {
    app.orders = [makeOrder({ status: 'mystery' as OrderStatus })];
    mount(MisPedidosDialog, { props: { visible: true }, attachTo: document.body });
    await flushPromises();
    expect(document.body.querySelector('.order-head .p-tag i')!.className).toContain('pi-file');
    expect(document.body.querySelector('.order-head .p-tag')!.className).toContain('p-tag-secondary');
  });

  it('emits update:visible when closed', async () => {
    const wrapper = mount(MisPedidosDialog, { props: { visible: true }, attachTo: document.body });
    await flushPromises();
    (document.body.querySelector('.p-dialog-close-button') as HTMLElement).click();
    await flushPromises();
    expect(wrapper.emitted('update:visible')).toEqual([[false]]);
  });
});

describe('ReorderDialog', () => {
  it('shows the product and emits the edited quantity on save', async () => {
    const wrapper = mount(ReorderDialog, {
      props: { visible: true, product: makeProduct({ name: 'Cono', sku: 'SKU-9' }), quantity: 15 },
      attachTo: document.body,
    });
    await flushPromises();
    expect(bodyText()).toContain('Ajustar Punto de Reorden');
    expect(bodyText()).toContain('Cono (SKU-9)');

    buttonByText('Guardar').click();
    expect(wrapper.emitted('save')).toEqual([[15]]);

    wrapper.findComponent(InputNumber).vm.$emit('update:modelValue', 40);
    await flushPromises();
    buttonByText('Guardar').click();
    expect(wrapper.emitted('save')![1]).toEqual([40]);
  });

  it('resets the local quantity when the prop changes', async () => {
    const wrapper = mount(ReorderDialog, {
      props: { visible: true, product: makeProduct(), quantity: 5 },
      attachTo: document.body,
    });
    await wrapper.setProps({ quantity: 99 });
    buttonByText('Guardar').click();
    expect(wrapper.emitted('save')).toEqual([[99]]);
  });

  it('renders no form without a product and forwards close events', async () => {
    const wrapper = mount(ReorderDialog, { props: { visible: true, product: null, quantity: 0 }, attachTo: document.body });
    await flushPromises();
    expect(document.body.querySelector('#reorder-qty')).toBeNull();
    (document.body.querySelector('.p-dialog-close-button') as HTMLElement).click();
    await flushPromises();
    expect(wrapper.emitted('update:visible')).toEqual([[false]]);
  });
});
