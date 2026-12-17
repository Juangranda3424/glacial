import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { tracker } from '../helpers/three-mock';

vi.mock('three', async () => (await import('../helpers/three-mock')).threeMock);
vi.mock('three/examples/jsm/controls/OrbitControls.js', async () => ({
  OrbitControls: (await import('../helpers/three-mock')).FakeControls,
}));

import ClienteView from '@/views/ClienteView.vue';
import { app } from '@/stores/app';
import { FetchMock } from '../helpers/fetch-mock';
import { IDS, makeClient, makeOrder, makeProduct, mockBackend } from '../helpers/fixtures';
import { allButtonsByLabel, bodyText, buttonByText, loginState, resetStore } from '../helpers/dom';

const ORDER_ID = IDS.order1;
let mock: FetchMock;

beforeEach(() => {
  tracker.reset();
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  resetStore();
  loginState('cliente', 'Clara Cliente', IDS.cliente);
  mock = mockBackend('CLIENTE').install();
  mock.on('GET', '/api/pedidos', () => new Promise(() => {})); // keep optimistic state
  app.products = [
    makeProduct({ id: 'p1', name: 'Paleta Fresa', flavor: 'Fresa', stock: 40, has3DModel: true }),
    makeProduct({ id: 'p2', name: 'Cono Vainilla', flavor: 'Vainilla', category: 'Conos', stock: 3, has3DModel: false }),
    makeProduct({ id: 'p3', name: 'Oculto', flavor: 'Secreto', isActive: false }),
  ];
});

afterEach(() => {
  vi.useRealTimers();
});

const dialog = () => document.body.querySelector('.p-dialog') as HTMLElement;

async function openTab(wrapper: ReturnType<typeof mount>, label: string) {
  const tab = wrapper.findAll('[role="tab"]').find((t) => t.text().includes(label))!;
  await tab.trigger('click');
  await flushPromises();
}

describe('ClienteView catalog (integration)', () => {
  it('lists only active products and filters by name or flavor', async () => {
    const wrapper = mount(ClienteView);
    expect(wrapper.findAll('.product-card')).toHaveLength(2);
    expect(wrapper.text()).not.toContain('Oculto');

    await wrapper.find('input[placeholder^="Buscar helados"]').setValue('zzz');
    expect(wrapper.findAll('.product-card')).toHaveLength(0);
    expect(wrapper.text()).toContain('No se encontraron productos con "zzz".');

    await wrapper.find('input[placeholder^="Buscar helados"]').setValue('VAINILLA');
    expect(wrapper.findAll('.product-card')).toHaveLength(1);
    expect(wrapper.text()).toContain('Cono Vainilla');

    await wrapper.find('input[placeholder^="Buscar helados"]').setValue('fresa');
    expect(wrapper.findAll('.product-card')).toHaveLength(1);
  });

  it('opens the 3D viewer for a product and closes it', async () => {
    const wrapper = mount(ClienteView, { attachTo: document.body });
    await wrapper.find('.product-card .product-action button').trigger('click');
    await flushPromises();

    expect(bodyText()).toContain('Visor 3D / Realidad Aumentada');
    expect(tracker.renderers).toHaveLength(1);

    (document.body.querySelector('button[aria-label="Cerrar visor"]') as HTMLElement).click();
    await flushPromises();
    expect(bodyText()).not.toContain('Visor 3D / Realidad Aumentada');
  });
});

describe('ClienteView tabs (integration)', () => {
  it('shows empty states for reminders and history', async () => {
    const wrapper = mount(ClienteView);
    await openTab(wrapper, 'Recordatorios');
    expect(wrapper.text()).toContain('No tienes borradores pendientes.');
    await openTab(wrapper, 'Historial');
    expect(wrapper.text()).toContain('No tienes pedidos confirmados aún.');
  });

  it('shows the pending counter and lists confirmed and dispatched orders in the history', async () => {
    app.orders = [
      makeOrder({ id: 'order-0001', status: 'pendiente' }),
      makeOrder({ id: 'order-0002', status: 'confirmado' }),
      makeOrder({ id: 'order-0003', status: 'despachado', dispatchDate: '2026-12-10' }),
      makeOrder({ id: 'order-0004', status: 'rechazado' }),
    ];
    const wrapper = mount(ClienteView);
    expect(wrapper.find('.tab-count').text()).toBe('1');

    await openTab(wrapper, 'Historial');
    const text = wrapper.text();
    expect(text).toContain('Pedido #0002');
    expect(text).toContain('Pedido #0003');
    expect(text).not.toContain('Pedido #0004');
  });

  it('jumps to the reminders tab when confirming from the banner', async () => {
    app.clients = [makeClient({ status: 'urgente', suggestedProducts: ['p1'] })];
    app.orders = [makeOrder({ id: 'order-0001', status: 'pendiente' })];
    const wrapper = mount(ClienteView);
    expect(wrapper.text()).toContain('Estimamos que tu stock se agota');

    const confirm = wrapper.find('.reminder-banner button');
    await confirm.trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Borradores Pendientes');
    expect(wrapper.text()).toContain('Pedido sugerido #0001');
  });
});

describe('ClienteView confirm flow (integration)', () => {
  beforeEach(() => {
    app.orders = [
      makeOrder({
        id: ORDER_ID,
        status: 'pendiente',
        items: [
          { productId: 'p1', productName: 'Paleta Fresa', quantity: 10, price: 2.5 },
          { productId: 'ghost', productName: 'Fantasma', quantity: 2, price: 1 },
        ],
        total: 27,
      }),
    ];
  });

  async function openConfirmDialog() {
    const wrapper = mount(ClienteView, { attachTo: document.body });
    await openTab(wrapper, 'Recordatorios');
    await wrapper.find('.order-panel button').trigger('click');
    await flushPromises();
    return wrapper;
  }

  it('opens the dialog with the order lines and total', async () => {
    await openConfirmDialog();
    const text = bodyText();
    expect(text).toContain('Confirmar Pedido');
    expect(text).toContain('Ajusta cantidades y confirma.');
    expect(text).toContain('Paleta Fresa');
    expect(text).toContain('Stock: 40 | $2.50');
    expect(text).toContain('Stock: 0 | $1.00'); // unknown product
    expect(text).toContain('Total$27.00');
  });

  it('adjusts quantities within stock bounds and recalculates the total', async () => {
    await openConfirmDialog();
    const total = () => dialog().querySelector('.total-value')!.textContent;
    const qty = () => Array.from(dialog().querySelectorAll('.qty-inline .table-strong')).map((n) => n.textContent!.trim());
    const [minus] = allButtonsByLabel('Quitar una unidad', dialog());
    const [plus] = allButtonsByLabel('Agregar una unidad', dialog());

    minus!.click();
    await flushPromises();
    expect(qty()).toEqual(['9', '2']);
    expect(total()).toBe('$24.50');

    plus!.click();
    plus!.click();
    await flushPromises();
    expect(qty()).toEqual(['11', '2']);
    expect(total()).toBe('$29.50');

    // Quantities never exceed the available stock (40).
    for (let i = 0; i < 40; i++) plus!.click();
    await flushPromises();
    expect(qty()[0]).toBe('40');

    // The ghost product has no stock record, so its buttons are ignored.
    allButtonsByLabel('Agregar una unidad', dialog())[1]!.click();
    await flushPromises();
    expect(qty()[1]).toBe('2');
  });

  it('confirms the order, updating the store and the API, then shows a success banner', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    app.orders[0]!.items = [{ productId: 'p1', productName: 'Paleta Fresa', quantity: 10, price: 2.5 }];
    const wrapper = await openConfirmDialog();

    allButtonsByLabel('Quitar una unidad', dialog())[0]!.click();
    await flushPromises();
    buttonByText('Confirmar', dialog()).click();
    await flushPromises();

    expect(app.orders[0]).toMatchObject({ status: 'confirmado', total: 22.5 });
    expect(mock.callsTo('PATCH', `/api/pedidos/${ORDER_ID}`).map((c) => c.body)).toEqual([
      { total: 22.5 },
      { estado_pedido: 'confirmado', total: 22.5 },
    ]);
    expect(wrapper.text()).toContain('Pedido #0001 confirmado. El equipo lo revisará para su despacho.');
    expect(bodyText()).not.toContain('Ajusta cantidades y confirma.');

    vi.advanceTimersByTime(5000);
    await flushPromises();
    expect(wrapper.text()).not.toContain('confirmado. El equipo lo revisará');
  });

  it('rejects the confirmation when stock is insufficient', async () => {
    const wrapper = await openConfirmDialog();
    buttonByText('Confirmar', dialog()).click(); // original quantities include an unknown product
    await flushPromises();
    expect(bodyText()).toContain('Producto Fantasma no encontrado');
    expect(app.orders[0]!.status).toBe('pendiente');
    expect(wrapper.text()).not.toContain('confirmado. El equipo');
  });

  it('refuses to confirm with every quantity at zero', async () => {
    app.orders[0]!.items = [{ productId: 'p1', productName: 'Paleta Fresa', quantity: 1, price: 2.5 }];
    await openConfirmDialog();
    allButtonsByLabel('Quitar una unidad', dialog())[0]!.click();
    await flushPromises();
    buttonByText('Confirmar', dialog()).click();
    await flushPromises();
    expect(bodyText()).toContain('Selecciona al menos una unidad para confirmar el pedido.');
    expect(app.orders[0]!.status).toBe('pendiente');
  });

  it('cancels the dialog without changing the order', async () => {
    await openConfirmDialog();
    buttonByText('Cancelar', dialog()).click();
    await flushPromises();
    expect(bodyText()).not.toContain('Ajusta cantidades y confirma.');
    expect(app.orders[0]!.status).toBe('pendiente');
  });

  it('closes the dialog from its close control', async () => {
    await openConfirmDialog();
    (document.body.querySelector('.p-dialog-close-button') as HTMLElement).click();
    await flushPromises();
    expect(bodyText()).not.toContain('Ajusta cantidades y confirma.');
  });

  it('covers defensive confirm branches', async () => {
    const wrapper = mount(ClienteView, { attachTo: document.body });
    const vm = wrapper.vm as unknown as {
      confirmVisible: boolean;
      confirmTotal: number;
      executeConfirm: () => void;
      adjustConfirmQty: (pid: string, delta: number) => void;
      qtyForItem: (pid: string, fallback: number) => number;
      confirmingOrder: { id: string; items: Array<{ productId: string; productName: string; quantity: number; price: number }> } | null;
      adjustQty: Record<string, number>;
    };

    // no confirming order: computed fallback and no-op execute
    expect(vm.confirmTotal).toBe(0);
    vm.executeConfirm();

    // open dialog then exercise setter true-branch (no reset)
    await openTab(wrapper, 'Recordatorios');
    await wrapper.find('.order-panel button').trigger('click');
    await flushPromises();
    expect(vm.confirmVisible).toBe(true);
    vm.confirmVisible = true;
    expect(vm.confirmingOrder).not.toBeNull();

    // missing adjustQty keys use fallbacks (item quantities: 10 and 2)
    vm.adjustQty = {};
    expect(vm.qtyForItem('p1', 9)).toBe(9);
    expect(vm.confirmTotal).toBe(27);
    vm.adjustConfirmQty('p1', 1); // current defaults to 0 when key missing
    expect(vm.adjustQty.p1).toBe(1);

    // executeConfirm falls back when key missing and confirmOrder fails without message
    vm.adjustQty = {};
    const storeMod = await import('@/stores/app');
    const spy = vi.spyOn(storeMod, 'confirmOrder').mockReturnValue({ success: false } as never);
    vm.executeConfirm();
    await flushPromises();
    expect(bodyText()).toContain('No se pudo confirmar el pedido.');
    spy.mockRestore();
  });
});
