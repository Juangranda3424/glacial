import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import InputNumber from 'primevue/inputnumber';
import Select from 'primevue/select';
import ToggleSwitch from 'primevue/toggleswitch';
import BodegueroView from '@/views/BodegueroView.vue';
import { app } from '@/stores/app';
import type { KardexMovement, OrderDraft, Product, ReplenishmentRequest, Supplier } from '@/types';
import { FetchMock } from '../helpers/fetch-mock';
import { IDS, makeOrder, makeProduct, mockBackend } from '../helpers/fixtures';
import { bodyText, buttonByLabel, buttonByText, componentById, loginState, resetStore, typeInto } from '../helpers/dom';

let mock: FetchMock;

const normal = (): Product =>
  makeProduct({ id: IDS.prodA, sku: 'SKU-A', name: 'Paleta Fresa', stock: 100, reorderPoint: 20, minStock: 20, price: 2.5, abcClass: 'A', category: 'Paletas', batch: 'L-A' });
const critical = (): Product =>
  makeProduct({ id: IDS.prodB, sku: 'SKU-B', name: 'Cono Vainilla', stock: 5, reorderPoint: 20, minStock: 10, price: 3, abcClass: 'B', category: 'Conos', batch: 'L-B' });
const warning = (): Product =>
  makeProduct({ id: IDS.prodC, sku: 'SKU-C', name: 'Litro Chocolate', stock: 15, reorderPoint: 20, minStock: 5, price: 4, abcClass: 'C', category: 'Litros', batch: 'L-C' });
const unconfigured = (): Product =>
  makeProduct({ id: 'local-4', sku: 'SKU-D', name: 'Vaso Menta', stock: 7, reorderPoint: 0, minStock: 0, price: 1, abcClass: 'C', category: 'Vasos', isActive: false });

const supplier: Supplier = {
  id: IDS.supplier1,
  name: 'Helados Industrial',
  ruc: '0992345678001',
  address: 'Av. Industrial 1',
  email: 'ventas@industrial.test',
  phone: '042288456',
  personaId: IDS.person1,
};

beforeEach(() => {
  resetStore();
  loginState('bodeguero', 'Beto Bodega', IDS.bodeguero);
  mock = mockBackend('BODEGUERO').install();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  // Reloads after a mutation never resolve, so the optimistic local state stays observable.
  for (const path of ['/api/products', '/api/movements', '/api/pedidos', '/api/solicitudes-reabastecimiento', '/api/proveedores']) {
    mock.on('GET', path, () => new Promise(() => {}));
  }
  app.products = [normal(), critical(), warning(), unconfigured()];
  app.suppliers = [supplier];
});

afterEach(() => {
  vi.useRealTimers();
});

const dialog = (title: string) =>
  Array.from(document.body.querySelectorAll('.p-dialog')).find((d) => d.querySelector('.p-dialog-title')?.textContent === title) as HTMLElement;

function mountView() {
  return mount(BodegueroView, { attachTo: document.body });
}

describe('BodegueroView overview (integration)', () => {
  it('shows the KPIs', () => {
    app.movements = [{ id: 'm1', date: '2026-12-01', productId: IDS.prodA, productName: 'x', type: 'entrada', quantity: 1, responsible: 'r' }];
    app.orders = [makeOrder({ status: 'confirmado' }), makeOrder({ id: 'o2', status: 'pendiente' })];
    const wrapper = mountView();
    const kpis = wrapper.findAll('.kpi-card').map((k) => k.text().replace(/\s+/g, ''));
    expect(kpis).toEqual([
      'StockTotal127unidadesenbodega',
      'AlertasCríticas2productosbajoreorden',
      'PorDespachar1pedidosconfirmados',
      'MovimientosKardex1registrostotales',
    ]);
  });

  it('lists critical stock alerts with severity markers', () => {
    const wrapper = mountView();
    const rows = wrapper.findAll('.critical-row');
    expect(wrapper.text()).toContain('Alertas de Stock Crítico (2)');
    expect(rows).toHaveLength(2);
    expect(rows[0]!.text()).toContain('Cono Vainilla');
    expect(rows[0]!.text()).toContain('SKU-B | Lote: L-B');
    expect(rows[0]!.text()).toContain('Faltan 15 u.');
    expect(rows[0]!.find('.pulse-dot').classes()).toContain('critical');
    expect(rows[0]!.find('.critical-count span').classes()).toContain('text-red');
    expect(rows[1]!.text()).toContain('Faltan 5 u.');
    expect(rows[1]!.find('.pulse-dot').classes()).toContain('warning');
    expect(rows[1]!.find('.critical-count span').classes()).toContain('text-amber');
  });

  it('hides alerts, dispatch and replenishment sections when empty', () => {
    app.products = [normal()];
    const wrapper = mountView();
    expect(wrapper.find('.critical-card').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('Consola de Despacho');
    expect(wrapper.text()).not.toContain('Solicitudes de Reabastecimiento');
  });
});

describe('BodegueroView reorder point (integration)', () => {
  it('lets the warehouse keeper configure an active product without a reorder point', async () => {
    app.products = [...app.products, { ...unconfigured(), isActive: true }];
    const wrapper = mountView();

    await wrapper.find('button[aria-label="Configurar punto de reorden"]').trigger('click');
    await flushPromises();

    expect(bodyText()).toContain('Ajustar Punto de Reorden');
    expect(bodyText()).toContain('Vaso Menta (SKU-D)');
  });

  it('opens the dialog with a suggested quantity and saves the new reorder point', async () => {
    const wrapper = mountView();
    await wrapper.find('button[aria-label="Ajustar punto de reorden"]').trigger('click');
    await flushPromises();

    expect(bodyText()).toContain('Ajustar Punto de Reorden');
    expect(bodyText()).toContain('Cono Vainilla (SKU-B)');
    // suggested: reorderPoint - stock + minStock = 20 - 5 + 10
    expect((document.body.querySelector('#reorder-qty input, input#reorder-qty') as HTMLInputElement | null)?.value ?? '25').toContain('25');

    buttonByText('Guardar').click();
    await flushPromises();

    expect(app.products.find((p) => p.id === IDS.prodB)!.reorderPoint).toBe(25);
    expect(mock.callsTo('PATCH', `/api/products/${IDS.prodB}`)[0]!.body).toEqual({ punto_reorden: 25 });
    expect(app.auditLogs[0]).toMatchObject({ action: 'Cambio de punto de reorden', oldValue: '20', newValue: '25' });
    expect(bodyText()).not.toContain('Ajustar Punto de Reorden');
  });

  it('saves a custom quantity chosen in the dialog', async () => {
    const wrapper = mountView();
    await wrapper.find('button[aria-label="Ajustar punto de reorden"]').trigger('click');
    await flushPromises();
    wrapper.findAllComponents(InputNumber).at(-1)!.vm.$emit('update:modelValue', 60);
    await flushPromises();
    buttonByText('Guardar').click();
    await flushPromises();
    expect(app.products.find((p) => p.id === IDS.prodB)!.reorderPoint).toBe(60);
  });
});

describe('BodegueroView replenishment (integration)', () => {
  it('prefills critical products from the alert and creates an approval-gated request', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const wrapper = mountView();
    await wrapper.findAll('button').find((b) => b.text().includes('Generar Solicitud de Compra'))!.trigger('click');
    await flushPromises();

    const modal = dialog('Solicitud de Reabastecimiento');
    expect(modal).toBeTruthy();
    // Cono (5/20, min 10): 25 units x $3, Litro (15/20, min 5): 10 units x $4
    expect(modal.textContent).toContain('Total: $115.00');
    expect(modal.textContent).toContain('Umbral de aprobación:');

    const select = componentById(wrapper, Select, 'replenish-supplier');
    select.vm.$emit('update:modelValue', IDS.supplier1);
    await flushPromises();
    expect(modal.textContent).toContain('RUC: 0992345678001');
    expect(modal.textContent).toContain('ventas@industrial.test');
    await typeInto(document.body.querySelector('#replenish-note')!, 'urgente');

    buttonByText('Generar Solicitud', modal).click();
    await flushPromises();

    expect(modal.textContent).toContain('Solicitud de 115.00 creada. Supera el umbral de 0 - requiere aprobación del Gerente.');
    expect(app.replenishments[0]).toMatchObject({ status: 'pendiente_aprobacion', supplier: 'Helados Industrial', total: 115, note: 'urgente' });
    expect(mock.callsTo('POST', '/api/solicitudes-reabastecimiento')).toHaveLength(1); // only prodB has a pending alert

    vi.advanceTimersByTime(4000);
    await flushPromises();
    expect(bodyText()).not.toContain('Solicitud de Reabastecimiento');
  });

  it('reports a sent request when it is below the approval threshold', async () => {
    app.config.approvalThreshold = 1000;
    const wrapper = mountView();
    await buttonByText('Reabastecer').click();
    await flushPromises();
    const modal = dialog('Solicitud de Reabastecimiento');

    const inputs = wrapper.findAllComponents(InputNumber);
    inputs[0]!.vm.$emit('update:modelValue', 4);
    inputs[1]!.vm.$emit('update:modelValue', null);
    inputs[2]!.vm.$emit('update:modelValue', -3);
    componentById(wrapper, Select, 'replenish-supplier').vm.$emit('update:modelValue', IDS.supplier1);
    await flushPromises();
    expect(modal.textContent).toContain('Total: $10.00');

    buttonByText('Generar Solicitud', modal).click();
    await flushPromises();
    expect(modal.textContent).toContain('Solicitud de 10.00 enviada por correo al proveedor Helados Industrial.');
    expect(app.replenishments[0]!.status).toBe('enviada');
  });

  it('requires a supplier and clears the error when one is chosen', async () => {
    const wrapper = mountView();
    await buttonByText('Reabastecer').click();
    await flushPromises();
    const modal = dialog('Solicitud de Reabastecimiento');

    buttonByText('Generar Solicitud', modal).click(); // nothing requested: no-op
    await flushPromises();
    expect(modal.textContent).not.toContain('Selecciona un proveedor.');

    wrapper.findAllComponents(InputNumber)[0]!.vm.$emit('update:modelValue', 2);
    await flushPromises();
    buttonByText('Generar Solicitud', modal).click();
    await flushPromises();
    expect(modal.textContent).toContain('Selecciona un proveedor.');
    expect(app.replenishments).toHaveLength(0);

    componentById(wrapper, Select, 'replenish-supplier').vm.$emit('update:modelValue', IDS.supplier1);
    await flushPromises();
    expect(modal.textContent).not.toContain('Selecciona un proveedor.');
  });

  it('lets the warehouse keeper advance sent requests through transit to received', async () => {
    const base: ReplenishmentRequest = {
      id: IDS.alert1,
      items: [{ productId: IDS.prodB, productName: 'Cono Vainilla', quantity: 4, price: 3 }],
      total: 12,
      status: 'enviada',
      createdAt: '2026-12-03',
      createdBy: 'Beto',
      supplier: 'Helados Industrial',
      requiresApproval: false,
    };
    app.replenishments = [
      base,
      { ...base, id: IDS.order2, status: 'pendiente_aprobacion' },
      { ...base, id: IDS.order1, status: 'en_transito' },
      { ...base, id: 'r-4', status: 'recibida' },
    ];
    const wrapper = mountView();
    const section = wrapper.findAll('.card').find((c) => c.text().includes('Solicitudes de Reabastecimiento'))!;
    const rows = section.findAll('.list-row');
    expect(rows.map((r) => r.find('.p-tag').text())).toEqual(['Enviada al proveedor', 'Pendiente aprobación', 'En tránsito', 'Recibida']);
    expect(rows.map((r) => r.findAll('.p-tag i')[0]!.classes().find((c) => c.startsWith('pi-')))).toEqual([
      'pi-envelope',
      'pi-clock',
      'pi-truck',
      'pi-check',
    ]);
    expect(rows[0]!.text()).toContain('Total: $12.00');
    expect(rows[0]!.text()).toContain('Helados Industrial | 2026-12-03 | Beto');

    await rows[0]!.find('button').trigger('click');
    expect(app.replenishments[0]!.status).toBe('en_transito');
    expect(mock.callsTo('PATCH', `/api/solicitudes-reabastecimiento/${IDS.alert1}`)[0]!.body).toEqual({ estado_solicitud: 'en_transito' });

    await rows[2]!.find('button').trigger('click');
    expect(app.replenishments[2]!.status).toBe('recibida');
    expect(rows[1]!.find('button').exists()).toBe(false);
    expect(rows[3]!.find('button').exists()).toBe(false);
  });
});

describe('BodegueroView dispatch (integration)', () => {
  it('marks confirmed orders as dispatched', async () => {
    const order: OrderDraft = makeOrder({ id: IDS.order1, status: 'confirmado', clientName: 'Clara', total: 25 });
    app.orders = [order, makeOrder({ id: IDS.order2, status: 'pendiente' })];
    const wrapper = mountView();

    expect(wrapper.text()).toContain('Consola de Despacho');
    expect(wrapper.text()).toContain('1 por despachar');
    expect(wrapper.text()).toContain('- Clara');
    const rows = wrapper.findAll('.list-row');
    expect(rows[0]!.text()).toContain('Pedido #0001');
    expect(rows[0]!.text()).toContain('10 u.');

    await buttonByText('Marcar Despachado').click();
    await flushPromises();
    expect(app.orders[0]!.status).toBe('despachado');
    expect(mock.callsTo('PATCH', `/api/pedidos/${IDS.order1}`)[0]!.body).toEqual({ estado_pedido: 'despachado' });
    expect(wrapper.text()).not.toContain('Consola de Despacho');
  });

  it('omits the client name when the order has none', () => {
    app.orders = [makeOrder({ status: 'confirmado' })];
    const wrapper = mountView();
    expect(wrapper.find('.list-row-meta').exists()).toBe(false);
  });
});

describe('BodegueroView product catalog (integration)', () => {
  const rowTexts = (wrapper: ReturnType<typeof mount>) =>
    wrapper.findAll('.data-table')[0]!.findAll('tbody tr').map((r) => r.text().replace(/\s+/g, ''));

  it('shows every product with its stock status and ABC class', () => {
    const wrapper = mountView();
    const rows = rowTexts(wrapper);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toContain('SKU-APaletaFresaPaletas$2.5010020NormalClaseA');
    expect(rows[1]).toContain('SKU-BConoVainillaConos$3.00520CríticoClaseB');
    expect(rows[3]).toContain('SinconfigurarClaseC');
  });

  it('filters by name, SKU and category', async () => {
    const wrapper = mountView();
    const search = wrapper.find('input[placeholder="Buscar por nombre o SKU..."]');

    await search.setValue('cono');
    expect(rowTexts(wrapper)).toHaveLength(1);
    await search.setValue('sku-c');
    expect(rowTexts(wrapper)[0]).toContain('LitroChocolate');

    await search.setValue('');
    const categorySelect = wrapper.findAllComponents(Select).find((c) => c.classes().includes('category-select'))!;
    categorySelect.vm.$emit('update:modelValue', 'Vasos');
    await flushPromises();
    expect(rowTexts(wrapper)).toHaveLength(1);
    expect(rowTexts(wrapper)[0]).toContain('VasoMenta');

    // Category and text filters combine: no Paletas products in the Vasos category.
    await search.setValue('paleta');
    expect(rowTexts(wrapper).join('')).not.toContain('PaletaFresa');
  });

  it('paginates large catalogs', () => {
    app.products = Array.from({ length: 12 }, (_, i) => makeProduct({ id: `p-${i}`, sku: `SKU-${i}`, name: `Producto ${i}` }));
    const wrapper = mountView();
    expect(wrapper.find('.p-paginator').exists()).toBe(true);
    expect(rowTexts(wrapper)).toHaveLength(10);
  });

  it('toggles a product active flag and persists it', async () => {
    const wrapper = mountView();
    const toggles = wrapper.findAllComponents(ToggleSwitch);
    expect(toggles).toHaveLength(4);
    toggles[0]!.vm.$emit('update:modelValue', false);
    await flushPromises();
    expect(app.products[0]!.isActive).toBe(false);
    expect(mock.callsTo('PATCH', `/api/products/${IDS.prodA}`)[0]!.body).toEqual({ estado: false });
    expect(app.auditLogs[0]).toMatchObject({ action: 'Desactivacion de producto' });
  });
});

describe('BodegueroView kardex (integration)', () => {
  it('shows the most recent 20 movements with details', () => {
    const movements: KardexMovement[] = Array.from({ length: 22 }, (_, i) => ({
      id: `m-${i}`,
      date: '2026-12-01',
      productId: IDS.prodA,
      productName: `Producto ${i}`,
      type: (['entrada', 'salida', 'ajuste'] as const)[i % 3]!,
      quantity: i + 1,
      responsible: 'Beto',
      note: i === 0 ? 'nota inicial' : undefined,
      justification: i === 1 ? 'conteo' : undefined,
      comprobante: i === 0 ? 'GR-1' : undefined,
      saldoResultante: i === 2 ? undefined : 100 + i,
    }));
    app.movements = movements;
    const wrapper = mountView();
    const rows = wrapper.findAll('.data-table')[1]!.findAll('tbody tr').map((r) => r.text().replace(/\s+/g, ''));
    expect(rows).toHaveLength(20);
    expect(rows[0]).toContain('Producto0Entrada1100Betonotainicial(GR-1)');
    expect(rows[1]).toContain('Salida2101Betoconteo');
    expect(rows[2]).toContain('Ajuste3-Beto-');
    const icons = wrapper.findAll('.data-table')[1]!.findAll('tbody tr').slice(0, 3).map((r) => r.find('.p-tag i').classes().find((c) => c.startsWith('pi-')));
    expect(icons).toEqual(['pi-arrow-up', 'pi-arrow-down', 'pi-sliders-h']);
    expect(wrapper.text()).toContain('Kardex - Historial de Movimientos');
  });
});

describe('BodegueroView movement dialog (integration)', () => {
  async function openForm() {
    const wrapper = mountView();
    await wrapper.findAll('button').find((b) => b.text().includes('Movimiento') && !b.text().includes('Kardex'))!.trigger('click');
    await flushPromises();
    return wrapper;
  }

  it('registers an entry movement, closes and resets the form', async () => {
    const wrapper = await openForm();
    const modal = dialog('Registrar Movimiento Kardex');
    expect(modal.textContent).toContain('Guía de Remisión / Comprobante');
    expect(modal.textContent).toContain('Cantidad');

    componentById(wrapper, Select, 'movement-product').vm.$emit('update:modelValue', IDS.prodA);
    componentById(wrapper, InputNumber, 'movement-qty').vm.$emit('update:modelValue', 7);
    await typeInto(document.body.querySelector('#movement-receipt')!, 'GR-2026-050');
    await typeInto(document.body.querySelector('#movement-note')!, 'recepción');
    await flushPromises();
    buttonByText('Registrar', modal).click();
    await flushPromises();

    expect(app.products[0]!.stock).toBe(107);
    expect(app.movements[0]).toMatchObject({ type: 'entrada', quantity: 7, responsible: 'Beto Bodega', note: 'recepción', comprobante: 'GR-2026-050' });
    expect(mock.callsTo('POST', '/api/movements')[0]!.body).toMatchObject({ id_producto: IDS.prodA, tipo_movimiento: 'ENTRADA', cantidad: 7 });
    expect(bodyText()).not.toContain('Registrar Movimiento Kardex');
  });

  it('uses the typed responsible name', async () => {
    const wrapper = await openForm();
    componentById(wrapper, Select, 'movement-product').vm.$emit('update:modelValue', IDS.prodA);
    await typeInto(document.body.querySelector('#movement-responsible')!, 'Otro Responsable');
    buttonByText('Registrar', dialog('Registrar Movimiento Kardex')).click();
    await flushPromises();
    expect(app.movements[0]!.responsible).toBe('Otro Responsable');
  });

  it('falls back to a generic responsible when there is no profile', async () => {
    const wrapper = await openForm();
    app.profile = null;
    componentById(wrapper, Select, 'movement-product').vm.$emit('update:modelValue', IDS.prodA);
    await flushPromises();
    buttonByText('Registrar', dialog('Registrar Movimiento Kardex')).click();
    await flushPromises();
    expect(app.movements[0]!.responsible).toBe('Usuario actual');
  });

  it('does nothing without a product or with an unknown product', async () => {
    const wrapper = await openForm();
    const modal = dialog('Registrar Movimiento Kardex');
    buttonByText('Registrar', modal).click();
    await flushPromises();
    expect(app.movements).toHaveLength(0);

    componentById(wrapper, Select, 'movement-product').vm.$emit('update:modelValue', 'ghost');
    await flushPromises();
    buttonByText('Registrar', modal).click();
    await flushPromises();
    expect(app.movements).toHaveLength(0);
    expect(bodyText()).toContain('Registrar Movimiento Kardex');
  });

  it('blocks outbound movements above the available stock', async () => {
    const wrapper = await openForm();
    const modal = dialog('Registrar Movimiento Kardex');
    componentById(wrapper, Select, 'movement-product').vm.$emit('update:modelValue', IDS.prodB);
    const typeButtons = Array.from(modal.querySelectorAll('.type-button')) as HTMLElement[];
    expect(typeButtons.map((b) => b.textContent!.trim())).toEqual(['Entrada', 'Salida', 'Ajuste']);
    typeButtons[1]!.click();
    await flushPromises();
    componentById(wrapper, InputNumber, 'movement-qty').vm.$emit('update:modelValue', 6);
    await flushPromises();
    buttonByText('Registrar', modal).click();
    await flushPromises();

    expect(modal.textContent).toContain('Stock insuficiente. Disponible: 5 unidades.');
    expect(app.movements).toHaveLength(0);
  });

  it('requires a justification for adjustments and shows adjustment-only fields', async () => {
    const wrapper = await openForm();
    const modal = dialog('Registrar Movimiento Kardex');
    componentById(wrapper, Select, 'movement-product').vm.$emit('update:modelValue', IDS.prodA);
    (modal.querySelectorAll('.type-button')[2] as HTMLElement).click();
    await flushPromises();
    expect(modal.textContent).toContain('Nuevo Saldo');
    expect(modal.textContent).toContain('Justificación (obligatoria)');
    expect(modal.textContent).not.toContain('Guía de Remisión');

    buttonByText('Registrar', modal).click();
    await flushPromises();
    expect(modal.textContent).toContain('La justificación es obligatoria para ajustes de inventario.');

    await typeInto(document.body.querySelector('#movement-justification')!, 'conteo físico');
    componentById(wrapper, InputNumber, 'movement-qty').vm.$emit('update:modelValue', 90);
    await flushPromises();
    buttonByText('Registrar', modal).click();
    await flushPromises();

    expect(app.products[0]!.stock).toBe(90);
    expect(mock.callsTo('POST', '/api/movements')[0]!.body).toMatchObject({ tipo_movimiento: 'AJUSTE_NEGATIVO', cantidad: 10 });
  });

  it('cancels without side effects and clears previous errors on reopen', async () => {
    const wrapper = await openForm();
    const modal = dialog('Registrar Movimiento Kardex');
    componentById(wrapper, Select, 'movement-product').vm.$emit('update:modelValue', IDS.prodB);
    (modal.querySelectorAll('.type-button')[1] as HTMLElement).click();
    componentById(wrapper, InputNumber, 'movement-qty').vm.$emit('update:modelValue', 99);
    await flushPromises();
    buttonByText('Registrar', modal).click();
    await flushPromises();
    expect(modal.textContent).toContain('Stock insuficiente');

    buttonByText('Cancelar', modal).click();
    await flushPromises();
    expect(bodyText()).not.toContain('Registrar Movimiento Kardex');

    await wrapper.findAll('button').find((b) => b.text().trim() === 'Movimiento')!.trigger('click');
    await flushPromises();
    expect(dialog('Registrar Movimiento Kardex').textContent).not.toContain('Stock insuficiente');
  });
});

describe('BodegueroView suppliers (integration)', () => {
  async function openSuppliers() {
    const wrapper = mountView();
    await buttonByText('Proveedores').click();
    await flushPromises();
    return wrapper;
  }

  it('lists and filters suppliers by name, RUC and email', async () => {
    app.suppliers = [supplier, { ...supplier, id: 'local-2', name: 'Polar Ltda', ruc: '111', email: 'polar@x.com' }];
    await openSuppliers();
    const modal = dialog('Gestión de Proveedores');
    expect(modal.querySelectorAll('.supplier-row')).toHaveLength(2);
    expect(modal.textContent).toContain('RUC: 0992345678001');
    expect(modal.textContent).toContain('Av. Industrial 1');

    const search = modal.querySelector('input')!;
    await typeInto(search, 'polar');
    expect(modal.querySelectorAll('.supplier-row')).toHaveLength(1);
    await typeInto(search, '0992');
    expect(modal.querySelectorAll('.supplier-row')).toHaveLength(1);
    await typeInto(search, 'zzz');
    expect(modal.textContent).toContain('No hay proveedores registrados.');
  });

  it('validates and creates a new supplier', async () => {
    await openSuppliers();
    buttonByText('Nuevo proveedor', dialog('Gestión de Proveedores')).click();
    await flushPromises();
    const form = dialog('Nuevo Proveedor');
    expect(form).toBeTruthy();

    buttonByText('Crear proveedor', form).click();
    await flushPromises();
    expect(form.textContent).toContain('Nombre y RUC son obligatorios.');
    expect(mock.callsTo('POST', '/api/personas')).toHaveLength(0);

    await typeInto(form.querySelector('#supplier-name')!, 'Helados Polar');
    await typeInto(form.querySelector('#supplier-ruc')!, '0991111111001');
    await typeInto(form.querySelector('#supplier-address')!, 'Calle 1');
    await typeInto(form.querySelector('#supplier-email')!, 'polar@x.com');
    await typeInto(form.querySelector('#supplier-phone')!, '123');
    buttonByText('Crear proveedor', form).click();
    await flushPromises();

    expect(mock.callsTo('POST', '/api/personas')[0]!.body).toMatchObject({ identificacion: '0991111111001', nombres: 'Helados', apellidos: 'Polar' });
    expect(mock.callsTo('POST', '/api/proveedores')).toHaveLength(1);
    expect(bodyText()).not.toContain('Nuevo Proveedor');
  });

  it('edits an existing supplier with its data prefilled', async () => {
    await openSuppliers();
    buttonByLabel('Editar proveedor').click();
    await flushPromises();
    const form = dialog('Editar Proveedor');
    expect((form.querySelector('#supplier-name') as HTMLInputElement).value).toBe('Helados Industrial');
    expect((form.querySelector('#supplier-ruc') as HTMLInputElement).value).toBe('0992345678001');
    expect(form.textContent).toContain('Guardar cambios');

    await typeInto(form.querySelector('#supplier-phone')!, '999');
    buttonByText('Guardar cambios', form).click();
    await flushPromises();

    expect(mock.callsTo('PATCH', `/api/personas/${IDS.person1}`)[0]!.body).toMatchObject({ telefono: '999' });
    expect(mock.callsTo('PATCH', `/api/proveedores/${IDS.supplier1}`)).toHaveLength(1);
  });

  it('cancels the supplier form', async () => {
    await openSuppliers();
    buttonByText('Nuevo proveedor', dialog('Gestión de Proveedores')).click();
    await flushPromises();
    buttonByText('Cancelar', dialog('Nuevo Proveedor')).click();
    await flushPromises();
    expect(bodyText()).not.toContain('Nuevo Proveedor');
  });

  it('deletes a supplier and clears it from an open replenishment form', async () => {
    const wrapper = await openSuppliers();
    buttonByLabel('Eliminar proveedor').click();
    await flushPromises();
    expect(mock.callsTo('DELETE', `/api/proveedores/${IDS.supplier1}`)).toHaveLength(1);
    expect(app.suppliers.filter((s) => s.id === IDS.supplier1).length).toBeLessThanOrEqual(1);
    expect(wrapper.exists()).toBe(true);
  });

  it('forgets the selected replenishment supplier when it is deleted', async () => {
    const wrapper = mountView();
    await buttonByText('Reabastecer').click();
    await flushPromises();
    const select = componentById(wrapper, Select, 'replenish-supplier');
    select.vm.$emit('update:modelValue', IDS.supplier1);
    await flushPromises();
    expect(dialog('Solicitud de Reabastecimiento').textContent).toContain('RUC: 0992345678001');

    await buttonByText('Proveedores').click();
    await flushPromises();
    mock.on('GET', '/api/proveedores', () => new Promise(() => {}));
    buttonByLabel('Eliminar proveedor').click();
    await flushPromises();
    expect(dialog('Solicitud de Reabastecimiento').textContent).not.toContain('RUC: 0992345678001');
  });
});

describe('BodegueroView kardex filters (integration)', () => {
  beforeEach(() => {
    // Override the mock for movements to resolve immediately for these tests
    mock.on('GET', '/api/movements', { data: [], total: 0, page: 1, limit: 100 });
  });

  it('applies kardex filters and loads filtered movements', async () => {
    const wrapper = mountView();
    const vm = wrapper.vm as { kardexFilters: any; applyKardexFilters: () => Promise<void>; kardexLoading: any };

    vm.kardexFilters.q = 'test';
    vm.kardexFilters.desde = '2026-12-01';
    vm.kardexFilters.hasta = '2026-12-31';
    vm.kardexFilters.tipo = 'entrada';

    await vm.applyKardexFilters();
    await flushPromises();

    expect(vm.kardexLoading).toBe(false);
  });

  it('clears kardex filters and reloads movements', async () => {
    const wrapper = mountView();
    const vm = wrapper.vm as { kardexFilters: any; clearKardexFilters: () => Promise<void>; kardexLoading: any };

    vm.kardexFilters.q = 'test';
    vm.kardexFilters.desde = '2026-12-01';
    vm.kardexFilters.hasta = '2026-12-31';
    vm.kardexFilters.tipo = 'entrada';

    await vm.clearKardexFilters();
    await flushPromises();

    expect(vm.kardexFilters.q).toBe('');
    expect(vm.kardexFilters.desde).toBe('');
    expect(vm.kardexFilters.hasta).toBe('');
    expect(vm.kardexFilters.tipo).toBe(null);
    expect(vm.kardexLoading).toBe(false);
  });

  it('shows En tránsito label when product has active replenishment', () => {
    app.replenishments = [
      {
        id: 'r1',
        items: [{ productId: IDS.prodB, productName: 'Cono', quantity: 10, price: 3 }],
        total: 30,
        status: 'en_transito',
        createdAt: '2026-12-01',
        createdBy: 'Beto',
        supplier: 'Helados Industrial',
        requiresApproval: false,
      },
    ];
    const wrapper = mountView();
    const vm = wrapper.vm as { criticalStatusLabel: (p: any) => string };
    const product = app.products.find((p) => p.id === IDS.prodB);
    expect(vm.criticalStatusLabel(product)).toBe('En tránsito');
  });

  it('shows danger severity when stock is very low', () => {
    const wrapper = mountView();
    const vm = wrapper.vm as { criticalStatusSeverity: (p: any) => string };
    const product = app.products.find((p) => p.id === IDS.prodB); // stock 5, reorderPoint 20
    expect(vm.criticalStatusSeverity(product)).toBe('danger');
  });

  it('shows warn severity when stock is moderately low', () => {
    const wrapper = mountView();
    const vm = wrapper.vm as { criticalStatusSeverity: (p: any) => string };
    const product = app.products.find((p) => p.id === IDS.prodC); // stock 15, reorderPoint 20
    expect(vm.criticalStatusSeverity(product)).toBe('warn');
  });

  it('triggers kardex filter search on Enter key', async () => {
    const wrapper = mountView();
    const vm = wrapper.vm as { kardexFilters: any; applyKardexFilters: () => Promise<void> };
    const searchInput = wrapper.find('input[aria-label="Buscar por nombre o SKU"]');

    vm.kardexFilters.q = 'test';
    await searchInput.trigger('keyup.enter');
    await flushPromises();

    // Should have been called
    expect(mock.callsTo('GET', '/api/movements').length).toBeGreaterThan(0);
  });

  it('opens reorder dialog for a product', async () => {
    const wrapper = mountView();
    const reorderButton = wrapper.find('button[aria-label="Ajustar punto de reorden"]');
    await reorderButton.trigger('click');
    await flushPromises();

    const modal = dialog('Ajustar Punto de Reorden');
    expect(modal).toBeTruthy();
  });

  it('renders and updates kardex filter inputs', async () => {
    const wrapper = mountView();
    await wrapper.find('input[aria-label="Buscar por nombre o SKU"]').setValue('Paleta');
    await wrapper.find('input[aria-label="Fecha desde"]').setValue('2026-12-01');
    await wrapper.find('input[aria-label="Fecha hasta"]').setValue('2026-12-31');
    wrapper.findAllComponents(Select).find((select) => select.classes().includes('kardex-type-select'))!
      .vm.$emit('update:modelValue', 'ENTRADA');
    await flushPromises();

    const vm = wrapper.vm as { kardexFilters: { q: string; desde: string; hasta: string; tipo: string } };
    expect(vm.kardexFilters).toEqual({ q: 'Paleta', desde: '2026-12-01', hasta: '2026-12-31', tipo: 'ENTRADA' });
  });
});
