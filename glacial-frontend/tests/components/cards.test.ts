import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import Dialog from 'primevue/dialog';
import InputNumber from 'primevue/inputnumber';
import Select from 'primevue/select';
import AppLogo from '@/components/AppLogo.vue';
import KpiCard from '@/components/KpiCard.vue';
import AbcSummaryGrid from '@/components/cards/AbcSummaryGrid.vue';
import AuditoriaTable from '@/components/cards/AuditoriaTable.vue';
import ClientCard from '@/components/cards/ClientCard.vue';
import ConfigUmbralesCard from '@/components/cards/ConfigUmbralesCard.vue';
import HistoryOrderCard from '@/components/cards/HistoryOrderCard.vue';
import PendingOrderCard from '@/components/cards/PendingOrderCard.vue';
import ProductCard from '@/components/cards/ProductCard.vue';
import ReminderBanner from '@/components/cards/ReminderBanner.vue';
import UsuariosCard from '@/components/cards/UsuariosCard.vue';
import { app } from '@/stores/app';
import { Fail, FetchMock } from '../helpers/fetch-mock';
import { ALL_USERS, userDto } from '../helpers/fixtures';
import { makeClient, makeOrder, makeProduct } from '../helpers/fixtures';
import { buttonByText, loginState, resetStore, textOf, typeInto } from '../helpers/dom';

beforeEach(() => {
  resetStore();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('AppLogo', () => {
  it('renders the brand', () => {
    const wrapper = mount(AppLogo);
    expect(wrapper.find('.brand-title').text()).toBe('Helados System');
    expect(wrapper.find('.brand-sub').text()).toBe('Inventarios 3D / RA');
  });
});

describe('KpiCard', () => {
  it('renders label, value, icon and tone, with an optional sublabel', async () => {
    const wrapper = mount(KpiCard, {
      props: { icon: 'pi-box', label: 'Stock Total', value: 42, tone: 'ice' },
    });
    expect(wrapper.find('.kpi-label').text()).toBe('Stock Total');
    expect(wrapper.find('.kpi-value').text()).toBe('42');
    expect(wrapper.find('.kpi-sub').exists()).toBe(false);
    expect(wrapper.find('.kpi-icon').classes()).toContain('tone-ice');
    expect(wrapper.find('.kpi-icon i').classes()).toContain('pi-box');

    await wrapper.setProps({ sublabel: 'unidades', value: '1.5K', tone: 'red' });
    expect(wrapper.find('.kpi-sub').text()).toBe('unidades');
    expect(wrapper.find('.kpi-value').text()).toBe('1.5K');
    expect(wrapper.find('.kpi-icon').classes()).toContain('tone-red');
  });
});

describe('AbcSummaryGrid', () => {
  it('shows the count and sold units for each class', () => {
    const wrapper = mount(AbcSummaryGrid, {
      props: {
        classA: [
          { id_producto: 'p1', codigo_sku: 'SKU-1', nombre: 'Paleta', unidades_vendidas: 5, participacion_porcentaje: 50, clasificacion: 'A' },
          { id_producto: 'p2', codigo_sku: 'SKU-2', nombre: 'Cono', unidades_vendidas: 7, participacion_porcentaje: 30, clasificacion: 'A' },
        ],
        classB: [
          { id_producto: 'p3', codigo_sku: 'SKU-3', nombre: 'Vaso', unidades_vendidas: 4, participacion_porcentaje: 20, clasificacion: 'B' },
        ],
        classC: [],
      },
    });
    const values = wrapper.findAll('.abc-summary-value').map((n) => n.text());
    const notes = wrapper.findAll('.abc-summary-note').map((n) => n.text());
    expect(values).toEqual(['2', '1', '0']);
    expect(notes).toEqual(['12 unidades vendidas', '4 unidades vendidas', '0 unidades vendidas']);
    expect(wrapper.text()).toContain('Clase A - Alta Rotación');
    expect(wrapper.text()).toContain('Clase C - Baja Rotación');
  });

  it('shows sold units for class C when populated', () => {
    const wrapper = mount(AbcSummaryGrid, {
      props: {
        classA: [],
        classB: [],
        classC: [
          { id_producto: 'p4', codigo_sku: 'SKU-4', nombre: 'Vainilla', unidades_vendidas: 3, participacion_porcentaje: 10, clasificacion: 'C' },
          { id_producto: 'p5', codigo_sku: 'SKU-5', nombre: 'Chocolate', unidades_vendidas: 2, participacion_porcentaje: 5, clasificacion: 'C' },
        ],
      },
    });
    const values = wrapper.findAll('.abc-summary-value').map((n) => n.text());
    const notes = wrapper.findAll('.abc-summary-note').map((n) => n.text());
    expect(values).toEqual(['0', '0', '2']);
    expect(notes).toEqual(['0 unidades vendidas', '0 unidades vendidas', '5 unidades vendidas']);
  });
});

describe('AuditoriaTable', () => {
  it('lists audit entries from the store', () => {
    const timestamp = '2026-12-01T15:30:00.000Z';
    app.auditLogs = [
      { id: 'a1', user: 'Ana', timestamp, action: 'Ajuste de inventario', entity: 'Paleta (SKU-1)', oldValue: '10 unidades', newValue: '20 unidades' },
    ];
    const wrapper = mount(AuditoriaTable);
    const text = textOf(wrapper);
    expect(text).toContain('Ana');
    expect(text).toContain('Ajuste de inventario');
    expect(text).toContain('Paleta (SKU-1)');
    expect(text).toContain('10 unidades');
    expect(text).toContain('20 unidades');
    expect(text).toContain(new Date(timestamp).toLocaleString('es'));
  });

  it('renders no rows without audit logs', () => {
    const wrapper = mount(AuditoriaTable);
    expect(wrapper.findAll('tbody tr.p-datatable-row, tbody tr[data-p-index]')).toHaveLength(0);
  });
});

describe('ClientCard', () => {
  it('renders the client summary and emits remind and build', async () => {
    const wrapper = mount(ClientCard, { props: { client: makeClient({ status: 'normal', purchaseCount: 3 }) } });
    expect(wrapper.text()).toContain('Clara Cliente');
    expect(wrapper.text()).toContain('Última compra: 2026-12-01');
    expect(wrapper.text()).toContain('Frecuencia: 7 días');
    expect(wrapper.text()).toContain('Normal');
    expect(wrapper.text()).not.toMatch(/\(\d+d\)/);
    expect(wrapper.find('.client-avatar').classes()).toContain('tone-emerald');
    expect(wrapper.find('.fea-value').classes()).not.toContain('text-red');

    await wrapper.find('button[aria-label="Enviar recordatorio"]').trigger('click');
    const buildButton = wrapper.findAll('button').find((b) => b.text().includes('Crear Borrador'))!;
    await buildButton.trigger('click');
    expect(wrapper.emitted('remind')).toHaveLength(1);
    expect(wrapper.emitted('build')).toHaveLength(1);
  });

  it('flags urgent clients and shows the new-customer hint for a single purchase', () => {
    const wrapper = mount(ClientCard, { props: { client: makeClient({ status: 'urgente', purchaseCount: 1 }) } });
    expect(wrapper.text()).toContain('Urgente');
    expect(wrapper.text()).toContain('(Cliente nuevo - 14 días)');
    expect(wrapper.text()).toMatch(/\(-?\d+d\)/);
    expect(wrapper.find('.client-avatar').classes()).toContain('tone-red');
    expect(wrapper.find('.fea-value').classes()).toContain('text-red');
    expect(wrapper.find('.client-actions i.pi-exclamation-triangle').exists()).toBe(true);
  });

  it('hides the new-customer hint when the urgent client bought more than once', () => {
    const wrapper = mount(ClientCard, { props: { client: makeClient({ status: 'urgente', purchaseCount: 4 }) } });
    expect(wrapper.text()).not.toContain('Cliente nuevo');
  });

  it('shows the upcoming state', () => {
    const wrapper = mount(ClientCard, { props: { client: makeClient({ status: 'proximo' }) } });
    expect(wrapper.text()).toContain('Próximo');
    expect(wrapper.find('.client-avatar').classes()).toContain('tone-amber');
    expect(wrapper.find('.fea-value').classes()).toContain('text-amber');
    expect(wrapper.find('.client-actions i.pi-clock').exists()).toBe(true);
    expect(wrapper.text()).toMatch(/\(-?\d+d\)/);
  });
});

describe('ConfigUmbralesCard', () => {
  it('saves the edited thresholds and shows a temporary confirmation', async () => {
    vi.useFakeTimers();
    app.config = { approvalThreshold: 100, draftExpiryDays: 5, preventiveEffectivenessTarget: 80, stockBreakTarget: 2 };
    const wrapper = mount(ConfigUmbralesCard);
    const inputs = wrapper.findAllComponents(InputNumber);
    expect(inputs).toHaveLength(4);
    expect(inputs.map((i) => i.props('modelValue'))).toEqual([100, 5, 80, 2]);

    inputs[0]!.vm.$emit('update:modelValue', 500);
    inputs[1]!.vm.$emit('update:modelValue', 9);
    inputs[2]!.vm.$emit('update:modelValue', 95);
    inputs[3]!.vm.$emit('update:modelValue', 1);
    await wrapper.find('button').trigger('click');

    expect(app.config).toEqual({ approvalThreshold: 500, draftExpiryDays: 9, preventiveEffectivenessTarget: 95, stockBreakTarget: 1 });
    expect(app.auditLogs[0]).toMatchObject({ oldValue: '$100', newValue: '$500' });
    expect(wrapper.text()).toContain('Configuración guardada correctamente.');

    vi.advanceTimersByTime(3000);
    await flushPromises();
    expect(wrapper.text()).not.toContain('Configuración guardada correctamente.');
  });
});

describe('HistoryOrderCard', () => {
  it('shows a confirmed order with its lines and totals', () => {
    const wrapper = mount(HistoryOrderCard, {
      props: {
        order: makeOrder({
          status: 'confirmado',
          id: 'abcdef-9876',
          items: [{ productId: 'p1', productName: 'Paleta Fresa', quantity: 4, price: 2.5 }],
          total: 10,
        }),
      },
    });
    const text = textOf(wrapper);
    expect(text).toContain('Pedido #9876');
    expect(text).toContain('Confirmado');
    expect(text).toContain('4 x $2.50 = $10.00');
    expect(text).toContain('Solicitado por Vendedor X');
    expect(wrapper.find('.order-total').text()).toBe('$10.00');
    expect(text).not.toContain('Despachado:');
    expect(wrapper.find('.order-head i.pi-check').exists()).toBe(true);
  });

  it('shows dispatched orders with the dispatch date', () => {
    const wrapper = mount(HistoryOrderCard, { props: { order: makeOrder({ status: 'despachado', dispatchDate: '2026-12-05' }) } });
    expect(wrapper.text()).toContain('Despachado');
    expect(wrapper.text()).toContain('| Despachado: 2026-12-05');
    expect(wrapper.find('.order-head i.pi-truck').exists()).toBe(true);
  });

  it('falls back to the raw status for other states', () => {
    const wrapper = mount(HistoryOrderCard, { props: { order: makeOrder({ status: 'rechazado' }) } });
    expect(wrapper.text()).toContain('rechazado');
  });
});

describe('PendingOrderCard', () => {
  it('shows stock information per line and emits confirm', async () => {
    app.products = [makeProduct({ id: 'p1', stock: 3, image: 'img.png' }), makeProduct({ id: 'p2', stock: 50, name: 'Cono' })];
    const order = makeOrder({
      id: 'order-0042',
      items: [
        { productId: 'p1', productName: 'Paleta Fresa', quantity: 10, price: 2.5 },
        { productId: 'p2', productName: 'Cono', quantity: 2, price: 1 },
        { productId: 'ghost', productName: 'Fantasma', quantity: 1, price: 4 },
      ],
      total: 31,
    });
    const wrapper = mount(PendingOrderCard, { props: { order } });
    const text = textOf(wrapper);
    expect(text).toContain('Pedido sugerido #0042');
    expect(text).toContain('Creado: 2026-12-01 | Por: Vendedor X');
    expect(text).toContain('Stock: 3');
    expect(text).toContain('Stock: ?');
    expect(text).toContain('Stock insuficiente');
    expect(wrapper.findAll('img')).toHaveLength(2);
    expect(wrapper.find('img').attributes('src')).toBe('img.png');
    expect(wrapper.find('.total-value').text()).toBe('$31.00');
    // Only the first and last lines are short on stock (unknown product counts as 0).
    expect(wrapper.findAll('.text-red')).toHaveLength(2);

    await wrapper.find('button').trigger('click');
    expect(wrapper.emitted('confirm')).toHaveLength(1);
  });
});

describe('ProductCard', () => {
  it('renders a healthy product with a 3D model', async () => {
    const wrapper = mount(ProductCard, { props: { product: makeProduct({ stock: 50, reorderPoint: 20, minStock: 10 }) } });
    const text = textOf(wrapper);
    expect(text).toContain('Paleta Fresa');
    expect(text).toContain('Sabor: Fresa | Paletas');
    expect(text).toContain('$2.50');
    expect(text).toContain('50 disp.');
    expect(text).toContain('50 / min. 10');
    expect(text).toContain('Ver en 3D / RA');
    expect(text).not.toContain('Bajo stock');
    expect(text).not.toContain('Solo foto');
    expect(wrapper.find('.stock-value').classes()).toContain('text-emerald');
    expect(wrapper.find('img').attributes('alt')).toBe('Paleta Fresa');

    await wrapper.find('.product-action button').trigger('click');
    expect(wrapper.emitted('select')).toHaveLength(1);
  });

  it('flags low stock and photo-only products', () => {
    const wrapper = mount(ProductCard, {
      props: { product: makeProduct({ stock: 5, reorderPoint: 20, has3DModel: false }) },
    });
    const text = textOf(wrapper);
    expect(text).toContain('Bajo stock');
    expect(text).toContain('Solo foto');
    expect(text).toContain('Ver detalle');
    expect(wrapper.find('.stock-value').classes()).toContain('text-red');
  });
});

describe('ReminderBanner', () => {
  beforeEach(() => {
    app.products = [makeProduct({ id: 'p1', name: 'Paleta Fresa' }), makeProduct({ id: 'p2', name: 'Cono' })];
  });

  it('renders nothing when no client is urgent', () => {
    app.clients = [makeClient({ status: 'normal' })];
    const wrapper = mount(ReminderBanner);
    expect(wrapper.find('.reminder-banner').exists()).toBe(false);
  });

  it('greets the user and lists suggested product names, without a confirm button when nothing is pending', () => {
    loginState('cliente', 'Ana María Torres');
    app.clients = [makeClient({ status: 'urgente', suggestedProducts: ['p1', 'ghost', 'p2'] })];
    const wrapper = mount(ReminderBanner);
    const text = textOf(wrapper);
    expect(text).toContain('Hola, Ana!');
    expect(text).toMatch(/Estimamos que tu stock se agota en -?\d+ días\./);
    expect(text).toContain('abastecimiento de Paleta Fresa, Cono.');
    expect(wrapper.find('button').exists()).toBe(false);
  });

  it('greets generically without a profile and emits confirm when there are pending orders', async () => {
    app.clients = [makeClient({ status: 'urgente' }), makeClient({ id: 'c2', status: 'normal' })];
    app.orders = [makeOrder({ status: 'pendiente' }), makeOrder({ id: 'o2', status: 'confirmado' })];
    const wrapper = mount(ReminderBanner);
    expect(textOf(wrapper)).toContain('Hola!');
    await wrapper.find('button').trigger('click');
    expect(wrapper.emitted('confirm')).toHaveLength(1);
  });

  it('exposes safe fallbacks when no urgent client is present', async () => {
    loginState('cliente', 'Ana');
    app.clients = [makeClient({ status: 'urgente', suggestedProducts: ['p1'] })];
    const wrapper = mount(ReminderBanner);
    expect(wrapper.text()).toContain('Paleta Fresa');

    app.clients = [makeClient({ status: 'normal' })];
    await flushPromises();
    const vm = wrapper.vm as unknown as { daysToStockOut: number; reminderProductNames: string };
    expect(vm.daysToStockOut).toBe(0);
    expect(vm.reminderProductNames).toBe('');
  });
});

describe('UsuariosCard', () => {
  let mock: FetchMock;
  beforeEach(() => {
    mock = new FetchMock().install();
    mock.on('GET', '/api/roles', []);
  });

  it('shows a loading state then the users with role and status tags', async () => {
    const inactive = userDto('u-inactive', 'VENDEDOR', { estado: false }, { nombres: 'Vera', apellidos: 'Vende' });
    const noName = userDto('u-bod', 'BODEGUERO', {}, { nombres: 'Beto', apellidos: 'Bod' });
    mock.on('GET', '/api/users', { data: [...ALL_USERS, inactive, noName], total: 6, page: 1, limit: 100 });

    const wrapper = mount(UsuariosCard);
    expect(wrapper.text()).toContain('Cargando usuarios...');
    await flushPromises();

    const rows = wrapper.findAll('.user-row');
    expect(rows).toHaveLength(6);
    const text = textOf(wrapper);
    expect(text).toContain('Gerente de Operaciones');
    expect(text).toContain('Bodeguero');
    expect(text).toContain('Vendedor');
    expect(text).toContain('Cliente');
    expect(text).toContain('Inactivo');
    expect(text).toContain('Activo');
    expect(rows[0]!.find('.user-row-avatar').classes()).toContain('tone-ice');
    expect(rows[1]!.find('.user-row-avatar').classes()).toContain('tone-amber');
    expect(rows[2]!.find('.user-row-avatar').classes()).toContain('tone-emerald');
    expect(rows[3]!.find('.user-row-avatar').classes()).toContain('tone-frost');
    expect(rows[0]!.find('.user-row-avatar').text()).toBe('A');
    expect(rows[0]!.find('.user-row-mail').text()).toBe('admin@glacial.test');
    expect(mock.callsTo('GET', '/api/users')[0]!.url).toBe('/api/users?page=1&limit=100');
  });

  it('uses the email initial when the user has no name', async () => {
    const user = userDto('u-x', 'CLIENTE', {}, { correo: 'zeta@x.com' });
    user.persona.nombres = '';
    user.persona.apellidos = '';
    user.username = '';
    mock.on('GET', '/api/users', { data: [user], total: 1, page: 1, limit: 100 });
    const wrapper = mount(UsuariosCard);
    await flushPromises();
    expect(wrapper.find('.user-row-avatar').text()).toBe('Z');
  });

  it('shows an empty state', async () => {
    mock.on('GET', '/api/users', { data: [], total: 0, page: 1, limit: 100 });
    const wrapper = mount(UsuariosCard);
    await flushPromises();
    expect(wrapper.text()).toContain('No hay usuarios registrados.');
  });

  it('shows an error state when the request fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mock.on('GET', '/api/users', new Fail(500, { message: 'boom' }));
    const wrapper = mount(UsuariosCard);
    await flushPromises();
    expect(wrapper.text()).toContain('No se pudo cargar la lista de usuarios.');
    expect(warn).toHaveBeenCalled();
  });

  it('toggles user active status', async () => {
    const user = userDto('u-active', 'CLIENTE', { estado: true }, { nombres: 'Clara', apellidos: 'Cliente' });
    mock.on('GET', '/api/users', { data: [user], total: 1, page: 1, limit: 100 });
    mock.on('PATCH', '/api/users/u-active', { ...user, estado: false });
    mock.on('GET', '/api/users', { data: [{ ...user, estado: false }], total: 1, page: 1, limit: 100 });

    const wrapper = mount(UsuariosCard);
    await flushPromises();

    const toggleButton = wrapper.find('.user-row-actions button');
    await toggleButton.trigger('click');
    await flushPromises();

    expect(mock.callsTo('PATCH', '/api/users/u-active')).toHaveLength(1);
  });

  it('shows error when toggle user status fails', async () => {
    const user = userDto('u-active', 'CLIENTE', { estado: true }, { nombres: 'Clara', apellidos: 'Cliente' });
    mock.on('GET', '/api/users', { data: [user], total: 1, page: 1, limit: 100 });
    mock.on('PATCH', '/api/users/u-active', new Fail(500, { message: 'Error al actualizar' }));

    const wrapper = mount(UsuariosCard);
    await flushPromises();

    const toggleButton = wrapper.find('.user-row-actions button');
    await toggleButton.trigger('click');
    await flushPromises();

    expect(wrapper.find('.p-message').exists()).toBe(true);
    expect(wrapper.find('.p-message').text()).toContain('Error al actualizar');
  });

  it('handles loadRoles error gracefully', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mock.on('GET', '/api/users', { data: ALL_USERS, total: 4, page: 1, limit: 100 });
    mock.on('GET', '/api/roles', new Fail(500, { message: 'Error loading roles' }));

    const wrapper = mount(UsuariosCard);
    await flushPromises();

    // Open create dialog which calls loadRoles
    const createButton = wrapper.findAll('button').find((b) => b.text().includes('Nuevo usuario'))!;
    await createButton.trigger('click');
    await flushPromises();

    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('builds user rows correctly with fallback initial', async () => {
    const user = userDto('u-no-name', 'CLIENTE', {}, { nombres: '', apellidos: '', correo: '' });
    user.username = 'user123';
    mock.on('GET', '/api/users', { data: [user], total: 1, page: 1, limit: 100 });
    const wrapper = mount(UsuariosCard);
    await flushPromises();
    // Should use username as fallback
    expect(wrapper.find('.user-row-avatar').text()).toBe('U');
  });

  it('submits create user form successfully', async () => {
    vi.useFakeTimers();
    mock.on('GET', '/api/users', { data: ALL_USERS, total: 4, page: 1, limit: 100 });
    mock.on('GET', '/api/roles', [{ id_rol: 'r1', nombre: 'GERENTE', descripcion: 'Gerente', estado: true }]);
    mock.on('POST', '/api/users', { ...userDto('u-new', 'GERENTE'), username: 'newuser' });
    mock.on('GET', '/api/users', { data: [...ALL_USERS, userDto('u-new', 'GERENTE')], total: 5, page: 1, limit: 100 });

    const wrapper = mount(UsuariosCard);
    await flushPromises();

    // Open create dialog to render form fields
    const createButton = wrapper.findAll('button').find((b) => b.text().includes('Nuevo usuario'))!;
    await createButton.trigger('click');
    await flushPromises();

    // Set form values directly on the component
    const vm = wrapper.vm as { formSuccess: any; showCreate: any };
    await typeInto(document.body.querySelector('#u-nombres')!, 'Juan');
    await typeInto(document.body.querySelector('#u-apellidos')!, 'Perez');
    await typeInto(document.body.querySelector('#u-identificacion')!, '1234567890');
    await typeInto(document.body.querySelector('#u-correo')!, 'juan@example.com');
    await typeInto(document.body.querySelector('#u-username')!, 'newuser');
    await typeInto(document.body.querySelector('#u-password input')!, 'password123');
    wrapper.findComponent(Select).vm.$emit('update:modelValue', 'r1');

    await flushPromises();
    await buttonByText('Crear usuario').click();
    await flushPromises();

    expect(vm.formSuccess).toContain('Usuario creado correctamente.');
    expect(mock.callsTo('POST', '/api/users')[0]!.body).toMatchObject({
      username: 'newuser',
      password: 'password123',
      person: { nombres: 'Juan', apellidos: 'Perez', identificacion: '1234567890' },
    });
    vi.advanceTimersByTime(1000);
    await flushPromises();
    expect(vm.showCreate).toBe(false);
    vi.useRealTimers();
  });

  it('shows form error when role is not selected on submit', async () => {
    mock.on('GET', '/api/users', { data: ALL_USERS, total: 4, page: 1, limit: 100 });
    mock.on('GET', '/api/roles', [{ id_rol: 'r1', nombre: 'GERENTE', descripcion: 'Gerente', estado: true }]);

    const wrapper = mount(UsuariosCard);
    await flushPromises();

    // Open create dialog to render form fields
    const createButton = wrapper.findAll('button').find((b) => b.text().includes('Nuevo usuario'))!;
    await createButton.trigger('click');
    await flushPromises();

    const vm = wrapper.vm as { form: any; formError: any; submitCreate: () => Promise<void> };
    vm.form.nombres = 'Juan';
    vm.form.apellidos = 'Perez';
    vm.form.identificacion = '1234567890';
    vm.form.correo = 'juan@example.com';
    vm.form.username = 'newuser';
    vm.form.password = 'password123';
    // Don't set roleId

    await vm.submitCreate();
    await flushPromises();

    expect(vm.formError).toContain('Selecciona un rol.');
  });

  it('shows form error when create user fails', async () => {
    mock.on('GET', '/api/users', { data: ALL_USERS, total: 4, page: 1, limit: 100 });
    mock.on('GET', '/api/roles', [{ id_rol: 'r1', nombre: 'GERENTE', descripcion: 'Gerente', estado: true }]);
    mock.on('POST', '/api/users', new Fail(400, { message: 'Username already exists' }));

    const wrapper = mount(UsuariosCard);
    await flushPromises();

    // Open create dialog to render form fields
    const createButton = wrapper.findAll('button').find((b) => b.text().includes('Nuevo usuario'))!;
    await createButton.trigger('click');
    await flushPromises();

    const vm = wrapper.vm as { form: any; formError: any; submitCreate: () => Promise<void> };
    vm.form.nombres = 'Juan';
    vm.form.apellidos = 'Perez';
    vm.form.identificacion = '1234567890';
    vm.form.correo = 'juan@example.com';
    vm.form.username = 'newuser';
    vm.form.password = 'password123';
    vm.form.roleId = 'r1';

    await vm.submitCreate();
    await flushPromises();

    expect(vm.formError).toContain('Username already exists');
  });

  it('closes create dialog on cancel', async () => {
    mock.on('GET', '/api/users', { data: ALL_USERS, total: 4, page: 1, limit: 100 });
    mock.on('GET', '/api/roles', [{ id_rol: 'r1', nombre: 'GERENTE', descripcion: 'Gerente', estado: true }]);

    const wrapper = mount(UsuariosCard);
    await flushPromises();

    // Open create dialog
    const createButton = wrapper.findAll('button').find((b) => b.text().includes('Nuevo usuario'))!;
    await createButton.trigger('click');
    await flushPromises();

    const vm = wrapper.vm as { showCreate: any };
    expect(vm.showCreate).toBe(true);
    await buttonByText('Cancelar').click();
    await flushPromises();
    expect(vm.showCreate).toBe(false);

    await wrapper.findComponent(Dialog).vm.$emit('update:visible', true);
    await flushPromises();
    expect(vm.showCreate).toBe(true);
    await wrapper.findComponent(Dialog).vm.$emit('update:visible', false);
    await flushPromises();
    expect(vm.showCreate).toBe(false);
  });

  it('opens create dialog and loads roles if needed', async () => {
    mock.on('GET', '/api/users', { data: ALL_USERS, total: 4, page: 1, limit: 100 });
    mock.on('GET', '/api/roles', [{ id_rol: 'r1', nombre: 'GERENTE', descripcion: 'Gerente', estado: true }]);

    const wrapper = mount(UsuariosCard);
    await flushPromises();

    const vm = wrapper.vm as { openCreate: () => void; showCreate: any; roles: any };
    vm.roles = []; // Clear roles to trigger load
    vm.openCreate();
    await flushPromises();

    expect(vm.showCreate).toBe(true);
    expect(vm.roles.length).toBeGreaterThan(0);
  });

  it('does not load roles if already loaded when opening create dialog', async () => {
    mock.on('GET', '/api/users', { data: ALL_USERS, total: 4, page: 1, limit: 100 });
    mock.on('GET', '/api/roles', [{ id_rol: 'r1', nombre: 'GERENTE', descripcion: 'Gerente', estado: true }]);

    const wrapper = mount(UsuariosCard);
    await flushPromises();

    const vm = wrapper.vm as { openCreate: () => void; showCreate: any; roles: any };
    const initialRolesLength = vm.roles.length;
    vm.openCreate();
    await flushPromises();

    expect(vm.showCreate).toBe(true);
    expect(vm.roles.length).toBe(initialRolesLength); // Should not reload
  });

  it('trims and lowercases email on submit', async () => {
    vi.useFakeTimers();
    mock.on('GET', '/api/users', { data: ALL_USERS, total: 4, page: 1, limit: 100 });
    mock.on('GET', '/api/roles', [{ id_rol: 'r1', nombre: 'GERENTE', descripcion: 'Gerente', estado: true }]);
    mock.on('POST', '/api/users', { ...userDto('u-new', 'GERENTE'), username: 'newuser' });
    mock.on('GET', '/api/users', { data: [...ALL_USERS, userDto('u-new', 'GERENTE')], total: 5, page: 1, limit: 100 });

    const wrapper = mount(UsuariosCard);
    await flushPromises();

    // Open create dialog
    const createButton = wrapper.findAll('button').find((b) => b.text().includes('Nuevo usuario'))!;
    await createButton.trigger('click');
    await flushPromises();

    await typeInto(document.body.querySelector('#u-nombres')!, 'Juan');
    await typeInto(document.body.querySelector('#u-apellidos')!, 'Perez');
    await typeInto(document.body.querySelector('#u-identificacion')!, '1234567890');
    await typeInto(document.body.querySelector('#u-correo')!, '  JUAN@EXAMPLE.COM  ');
    await typeInto(document.body.querySelector('#u-username')!, 'newuser');
    await typeInto(document.body.querySelector('#u-password input')!, 'password123');
    wrapper.findComponent(Select).vm.$emit('update:modelValue', 'r1');
    await buttonByText('Crear usuario').click();
    await flushPromises();

    const call = mock.callsTo('POST', '/api/users')[0];
    expect(call.body.person.correo).toBe('juan@example.com');
    vi.useRealTimers();
  });
});
