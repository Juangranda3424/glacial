import { beforeEach, describe, expect, it } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import Select from 'primevue/select';
import GerenteView from '@/views/GerenteView.vue';
import { app } from '@/stores/app';
import type { OrderStatus, ReplenishmentRequest, ReplenishmentStatus } from '@/types';
import { FetchMock } from '../helpers/fetch-mock';
import { IDS, makeOrder, makeProduct, mockBackend } from '../helpers/fixtures';
import { loginState, resetStore } from '../helpers/dom';

let mock: FetchMock;
const ORDER_ID = IDS.order1;

beforeEach(() => {
  resetStore();
  loginState('gerente', 'Gina Gerente', IDS.admin);
  mock = mockBackend('ADMIN').install();
  // Keep optimistic local state: reloads after a mutation never resolve.
  mock.on('GET', '/api/pedidos', () => new Promise(() => {}));
  mock.on('GET', '/api/solicitudes-reabastecimiento', () => new Promise(() => {}));
});

async function openTab(wrapper: ReturnType<typeof mount>, label: string) {
  const tab = wrapper.findAll('[role="tab"]').find((t) => t.text().includes(label))!;
  await tab.trigger('click');
  await flushPromises();
}

function replenishment(overrides: Partial<ReplenishmentRequest> = {}): ReplenishmentRequest {
  return {
    id: 'solicitud-0001',
    items: [{ productId: 'p1', productName: 'Paleta Fresa', quantity: 4, price: 2.5 }],
    total: 10,
    status: 'pendiente_aprobacion',
    createdAt: '2026-12-03',
    createdBy: 'Beto',
    supplier: 'Helados Industrial',
    requiresApproval: true,
    ...overrides,
  };
}

describe('GerenteView dashboard (integration)', () => {
  it('computes KPIs from products and orders', () => {
    app.config = { approvalThreshold: 100, draftExpiryDays: 5, preventiveEffectivenessTarget: 80, stockBreakTarget: 1 };
    app.products = [
      makeProduct({ id: 'p1', name: 'Paleta Fresa', sku: 'SKU-1', stock: 0, soldCount: 100, price: 10, abcClass: 'A' }),
      makeProduct({ id: 'p2', name: 'Cono', sku: 'SKU-2', stock: 10, soldCount: 50, price: 20, abcClass: 'B' }),
      makeProduct({ id: 'p3', name: 'Vaso', sku: 'SKU-3', stock: 7, soldCount: 0, price: 5, abcClass: 'C' }),
    ];
    app.orders = [
      makeOrder({ id: 'order-0001', status: 'pendiente', createdBy: 'Vera' }),
      makeOrder({ id: 'order-0002', status: 'confirmado', createdBy: 'Vera' }),
    ];
    app.replenishments = [replenishment()];
    const wrapper = mount(GerenteView);

    const kpis = wrapper.findAll('.kpi-card').map((k) => k.text().replace(/\s+/g, ''));
    expect(kpis[0]).toContain('EfectividadPreventiva50%Meta:80%');
    expect(wrapper.findAll('.kpi-value')[0]!.classes()).toContain('text-amber');
    expect(kpis[1]).toContain('RoturasdeStock1Meta:1');
    expect(wrapper.findAll('.kpi-value')[1]!.classes()).toContain('text-red');
    expect(kpis[2]).toContain('VentasdelPeriodo$2.0K150unidadesvendidas');
    expect(kpis[3]).toContain('ÓrdenesPendientes21pedidos+1reabast.');
    expect(wrapper.find('[role="tab"] .tab-count').text()).toBe('2');
  });

  it('defaults to full effectiveness and zero breaks with no data', () => {
    const wrapper = mount(GerenteView);
    const values = wrapper.findAll('.kpi-value');
    expect(values[0]!.text()).toBe('100%');
    expect(values[0]!.classes()).toContain('text-emerald');
    expect(values[1]!.text()).toBe('0');
    expect(values[1]!.classes()).toContain('text-emerald');
    expect(values[2]!.text()).toBe('$0.0K');
    expect(wrapper.find('[role="tab"] .tab-count').exists()).toBe(false);
    expect(wrapper.find('.abc-bar .a').attributes('style')).toContain('width: 0%');
  });

  it('shows the ABC rotation bar and ranking sorted by units sold', () => {
    app.products = [
      makeProduct({ id: 'p1', name: 'Bajo', soldCount: 10, abcClass: 'C' }),
      makeProduct({ id: 'p2', name: 'Alto', soldCount: 40, abcClass: 'A' }),
      makeProduct({ id: 'p3', name: 'Medio', soldCount: 20, abcClass: 'B' }),
      makeProduct({ id: 'p4', name: 'Otro A', soldCount: 5, abcClass: 'A' }),
    ];
    const wrapper = mount(GerenteView);
    expect(wrapper.find('.abc-segment.a').text()).toBe('A (2)');
    expect(wrapper.find('.abc-segment.b').text()).toBe('B (1)');
    expect(wrapper.find('.abc-segment.c').text()).toBe('C (1)');
    expect(wrapper.find('.abc-segment.a').attributes('style')).toContain('width: 50%');
    expect(wrapper.find('.abc-segment.b').attributes('style')).toContain('width: 25%');

    const rows = wrapper.findAll('.abc-row');
    expect(rows.map((r) => r.find('.abc-name p').text())).toEqual(['Alto', 'Medio', 'Bajo', 'Otro A']);
    expect(rows[0]!.find('.abc-fill').attributes('style')).toContain('width: 100%');
    expect(rows[1]!.find('.abc-fill').attributes('style')).toContain('width: 50%');
    expect(rows[0]!.text()).toContain('Clase A');
    expect(rows[0]!.text()).toContain('40 u.');
    expect(wrapper.find('.abc-summary-grid').exists()).toBe(true);
  });

  it('lets the manager change the ABC window', async () => {
    const wrapper = mount(GerenteView);
    const select = wrapper.findComponent(Select);
    expect(select.props('modelValue')).toBe('30');
    select.vm.$emit('update:modelValue', '90');
    await flushPromises();
    expect(select.props('modelValue')).toBe('90');
  });
});

describe('GerenteView approvals (integration)', () => {
  it('shows empty states when there is nothing to approve', async () => {
    const wrapper = mount(GerenteView);
    await openTab(wrapper, 'Aprobaciones');
    expect(wrapper.text()).toContain('No hay pedidos registrados.');
    expect(wrapper.text()).toContain('No hay solicitudes de reabastecimiento.');
  });

  it('renders order statuses and approves or rejects pending orders through the API', async () => {
    const statuses: OrderStatus[] = ['pendiente', 'aprobado', 'confirmado', 'rechazado', 'despachado', 'en_transito', 'borrador'];
    app.orders = statuses.map((status, i) =>
      makeOrder({
        id: i === 0 ? ORDER_ID : `order-000${i}`,
        status,
        clientName: i === 0 ? 'Clara' : undefined,
        items: [{ productId: 'p1', productName: 'Paleta Fresa', quantity: 2, price: 1.25 }],
        total: 2.5,
      }),
    );
    const wrapper = mount(GerenteView);
    await openTab(wrapper, 'Aprobaciones');

    const rows = wrapper.findAll('.approval-row').slice(0, 7);
    expect(rows.map((r) => r.find('.approval-head .p-tag').text())).toEqual([
      'Pendiente',
      'Aprobado',
      'Confirmado',
      'Rechazado',
      'Despachado',
      'En transito',
      'Borrador',
    ]);
    const icons = rows.map((r) => r.find('.approval-head .p-tag i').classes().find((c) => c.startsWith('pi-')));
    expect(icons).toEqual(['pi-clock', 'pi-check', 'pi-check', 'pi-times', 'pi-truck', 'pi-truck', 'pi-clock']);
    expect(rows[0]!.text()).toContain('| Cliente: Clara');
    expect(rows[0]!.text()).toContain('2 x $1.25 = $2.50');
    expect(rows[0]!.text()).toContain('Total: $2.50');
    // Only the pending order offers actions.
    expect(wrapper.findAll('.approval-actions')).toHaveLength(1);
    expect(wrapper.text()).toContain('1 pendientes');

    const [approve, reject] = rows[0]!.findAll('button');
    await approve!.trigger('click');
    await flushPromises();
    expect(app.orders[0]!.status).toBe('aprobado');
    expect(mock.callsTo('PATCH', `/api/pedidos/${ORDER_ID}`)[0]!.body).toEqual({ estado_pedido: 'aprobado' });

    app.orders[0]!.status = 'pendiente';
    await flushPromises();
    await reject!.trigger('click');
    await flushPromises();
    expect(app.orders[0]!.status).toBe('rechazado');
    expect(mock.callsTo('PATCH', `/api/pedidos/${ORDER_ID}`)[1]!.body).toEqual({ estado_pedido: 'rechazado' });
  });

  it('renders replenishment requests and approves pending ones', async () => {
    const reqId = 'dddddddd-dddd-4ddd-8ddd-00000000bb01';
    const statuses: ReplenishmentStatus[] = ['pendiente_aprobacion', 'enviada', 'en_transito', 'recibida'];
    app.config.approvalThreshold = 5;
    app.replenishments = statuses.map((status, i) =>
      replenishment({ id: i === 0 ? reqId : `solicitud-000${i}`, status, requiresApproval: i === 0 }),
    );
    const wrapper = mount(GerenteView);
    await openTab(wrapper, 'Aprobaciones');

    const section = wrapper.findAll('.card').find((c) => c.text().includes('Aprobación de Reabastecimiento'))!;
    const rows = section.findAll('.approval-row');
    expect(rows.map((r) => r.find('.approval-head .p-tag').text())).toEqual(['Pendiente', 'Enviada', 'En tránsito', 'Recibida']);
    expect(rows[0]!.text()).toContain('Requiere aprobación (>5)');
    expect(rows[1]!.text()).not.toContain('Requiere aprobación');
    expect(rows[0]!.text()).toContain('Helados Industrial | 2026-12-03 | Beto');
    expect(rows[0]!.text()).toContain('4 x $2.50');
    expect(section.findAll('.approval-actions')).toHaveLength(1);

    await rows[0]!.find('button').trigger('click');
    await flushPromises();
    expect(app.replenishments[0]!.status).toBe('enviada');
    expect(mock.callsTo('PATCH', `/api/solicitudes-reabastecimiento/${reqId}`)[0]!.body).toEqual({ estado_solicitud: 'enviada' });
  });

  it('uses a fallback icon for unknown order statuses', async () => {
    app.orders = [makeOrder({ id: ORDER_ID, status: 'raro' as never })];
    const wrapper = mount(GerenteView);
    await openTab(wrapper, 'Aprobaciones');
    const row = wrapper.findAll('.approval-row')[0]!;
    expect(row.find('.approval-head .p-tag i').classes()).toContain('pi-file');
  });
});

describe('GerenteView other tabs (integration)', () => {
  it('loads users from the auth service in the users tab', async () => {
    const wrapper = mount(GerenteView);
    await flushPromises();
    await openTab(wrapper, 'Gestión de Usuarios');
    expect(mock.callsTo('GET', '/api/users').length).toBeGreaterThan(0);
    expect(wrapper.text()).toContain('Clara Cliente');
    expect(wrapper.text()).toContain('Política de Activación');
  });

  it('shows the audit trail', async () => {
    app.auditLogs = [
      { id: 'a1', user: 'Gina', timestamp: '2026-12-01T10:00:00Z', action: 'Cambio de punto de reorden', entity: 'Cono (SKU-2)', oldValue: '5', newValue: '8' },
    ];
    const wrapper = mount(GerenteView);
    await openTab(wrapper, 'Auditoría');
    expect(wrapper.text()).toContain('Bitácora de Auditoría Inmutable');
    expect(wrapper.text()).toContain('Cambio de punto de reorden');
    expect(wrapper.text()).toContain('Cono (SKU-2)');
  });

  it('edits the global thresholds from the configuration tab', async () => {
    const wrapper = mount(GerenteView);
    await openTab(wrapper, 'Configuración');
    expect(wrapper.text()).toContain('Umbrales Globales');
    const save = wrapper.findAll('button').find((b) => b.text().includes('Guardar Configuración'))!;
    await save.trigger('click');
    expect(wrapper.text()).toContain('Configuración guardada correctamente.');
  });
});
