import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { tracker } from '../helpers/three-mock';

vi.mock('three', async () => {
  const mod = await import('../helpers/three-mock');
  return mod.threeMock;
});
vi.mock('three/examples/jsm/controls/OrbitControls.js', async () => {
  const mod = await import('../helpers/three-mock');
  return { OrbitControls: mod.FakeControls };
});

import Viewer3D from '@/components/Viewer3D.vue';
import Viewer3DModal from '@/components/Viewer3DModal.vue';
import { makeProduct } from '../helpers/fixtures';
import { bodyText, buttonByLabel, buttonByText } from '../helpers/dom';

beforeEach(() => {
  tracker.reset();
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
});

function open(props: Record<string, unknown> = {}, stubViewer = true) {
  return mount(Viewer3DModal, {
    props: { product: makeProduct(), ...props },
    attachTo: document.body,
    global: stubViewer ? { stubs: { Viewer3D: true } } : undefined,
  });
}

describe('Viewer3DModal', () => {
  it('shows the product details and the loading state until the model is ready', async () => {
    const wrapper = open();
    await flushPromises();
    const text = bodyText();
    expect(text).toContain('Visor 3D / Realidad Aumentada');
    expect(text).toContain('Paleta Fresa');
    expect(text).toContain('Lote: L-1');
    expect(text).toContain('SaborFresa');
    expect(text).toContain('Tamaño60 ml');
    expect(text).toContain('Precio$2.50');
    expect(text).toContain('100 unidades');
    expect(text).toContain('Cargando modelo 3D...');
    expect(text).toContain('Arrastra para rotar 360°');
    expect(wrapper.findComponent(Viewer3D).exists()).toBe(true);

    wrapper.findComponent(Viewer3D).vm.$emit('ready');
    await flushPromises();
    expect(bodyText()).not.toContain('Cargando modelo 3D...');
  });

  it('hides the loader as soon as the real viewer renders its first frame', async () => {
    vi.stubGlobal('requestAnimationFrame', () => 1);
    const wrapper = open({}, false);
    await flushPromises();
    expect(wrapper.findComponent(Viewer3D).exists()).toBe(true);
    expect(tracker.renderers).toHaveLength(1);
    expect(bodyText()).not.toContain('Cargando modelo 3D...');
  });

  it.each([
    ['Conos', 'cone'],
    ['Litros', 'tub'],
    ['Vasos', 'tub'],
    ['Paletas', 'bar'],
    ['Especiales', 'bar'],
  ] as const)('picks the %s shape as %s', async (category, shape) => {
    const wrapper = open({ product: makeProduct({ category }) });
    await flushPromises();
    expect(wrapper.findComponent(Viewer3D).props()).toMatchObject({ shape, color: '#ff0000' });
  });

  it('highlights stock below the minimum', async () => {
    const first = open({ product: makeProduct({ stock: 2, minStock: 10 }) });
    await flushPromises();
    const tags = Array.from(document.body.querySelectorAll('.viewer-line .p-tag')) as HTMLElement[];
    expect(tags[0]!.style.background).toContain('--red-100');

    first.unmount();
    open({ product: makeProduct({ stock: 50, minStock: 10 }) });
    await flushPromises();
    const ok = Array.from(document.body.querySelectorAll('.viewer-line .p-tag')) as HTMLElement[];
    expect(ok[0]!.style.background).toContain('--emerald-100');
  });

  it('toggles the simulated AR mode and back to 3D', async () => {
    const wrapper = open();
    await flushPromises();

    buttonByText('Ver en RA (Espacio Real)').click();
    await flushPromises();
    expect(bodyText()).toContain('Modo RA simulado (prototipo)');
    expect(wrapper.findComponent(Viewer3D).exists()).toBe(false);
    expect(bodyText()).not.toContain('Cargando modelo 3D...');

    buttonByText('Volver a 3D').click();
    await flushPromises();
    expect(wrapper.findComponent(Viewer3D).exists()).toBe(true);
    expect(bodyText()).toContain('Cargando modelo 3D...');
    expect(bodyText()).toContain('Ver en RA (Espacio Real)');
  });

  it('hides the add-to-cart action by default and shows it on demand', async () => {
    const first = open();
    await flushPromises();
    expect(bodyText()).not.toContain('Agregar al borrador');
    first.unmount();
    open({ showAddToCart: true });
    await flushPromises();
    expect(bodyText()).toContain('Agregar al borrador');
  });

  it('emits addToCart and close when adding to the draft', async () => {
    const wrapper = open({ showAddToCart: true, product: makeProduct({ id: 'prod-7' }) });
    await flushPromises();
    buttonByText('Agregar al borrador').click();
    await flushPromises();
    expect(wrapper.emitted('addToCart')).toEqual([['prod-7']]);
    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('emits close from the close button and the dialog close control', async () => {
    const wrapper = open();
    await flushPromises();
    buttonByLabel('Cerrar visor').click();
    await flushPromises();
    expect(wrapper.emitted('close')).toHaveLength(1);

    wrapper.unmount();

    const second = open();
    await flushPromises();
    expect(document.body.querySelectorAll('.p-dialog-close-button')).toHaveLength(0); // header is hidden
    second.findComponent({ name: 'Dialog' }).vm.$emit('update:visible', false);
    await flushPromises();
    expect(second.emitted('close')).toHaveLength(1);
  });

  it('does not emit close when the dialog reports visible=true', async () => {
    const wrapper = open();
    await flushPromises();
    wrapper.findComponent({ name: 'Dialog' }).vm.$emit('update:visible', true);
    await flushPromises();
    expect(wrapper.emitted('close')).toBeUndefined();
  });
});
