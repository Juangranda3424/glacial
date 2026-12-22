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
vi.mock('three/examples/jsm/loaders/GLTFLoader.js', async () => {
  const { FakeObject } = await import('../helpers/three-mock');
  return {
    GLTFLoader: class {
      async loadAsync() {
        return { scene: new FakeObject() };
      }
    },
  };
});

import Viewer3D from '@/components/Viewer3D.vue';
import Viewer3DModal from '@/components/Viewer3DModal.vue';
import { makeProduct } from '../helpers/fixtures';
import { bodyText, buttonByLabel, buttonByText } from '../helpers/dom';

beforeEach(() => {
  tracker.reset();
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  Reflect.deleteProperty(navigator, 'xr');
});

function stubXR(supported: boolean) {
  const session = {
    addEventListener: vi.fn(),
    end: vi.fn().mockResolvedValue(undefined),
  };
  Object.defineProperty(navigator, 'xr', {
    configurable: true,
    value: {
      isSessionSupported: vi.fn().mockResolvedValue(supported),
      requestSession: vi.fn().mockResolvedValue(session),
    },
  });
  return session;
}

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

  it('starts and ends a real WebXR session when AR is supported', async () => {
    const session = stubXR(true);
    open({}, false);
    await flushPromises();

    buttonByText('Ver en RA (Espacio Real)').click();
    await flushPromises();
    expect(bodyText()).toContain('La sesión de realidad aumentada está activa');
    expect(tracker.renderers[0]!.xr.enabled).toBe(true);
    expect(tracker.renderers[0]!.xr.session).toBe(session);

    buttonByText('Volver a 3D').click();
    await flushPromises();
    expect(session.end).toHaveBeenCalled();
    expect(bodyText()).not.toContain('La sesión de realidad aumentada está activa');
  });

  it('shows a clear fallback when the device does not support AR', async () => {
    stubXR(false);
    open();
    await flushPromises();
    expect(bodyText()).toContain('RA no disponible');
    expect(bodyText()).toContain('Tu dispositivo no admite RA');
  });

  it('shows photo and description when the product has no 3D model', async () => {
    open({ product: makeProduct({ has3DModel: false, modelUrl: null }) });
    await flushPromises();
    expect(bodyText()).toContain('Sin modelo 3D disponible: foto del producto');
    expect(bodyText()).toContain('Paletas · Fresa · 60 ml');
    expect(document.body.querySelector('.photo-fallback img')).not.toBeNull();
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

  it('handles error when checking AR support', async () => {
    const xr = {
      isSessionSupported: vi.fn().mockRejectedValue(new Error('XR error')),
    };
    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: xr,
    });
    open();
    await flushPromises();
    // Should handle the error gracefully
    expect(bodyText()).toContain('RA no disponible');
  });

  it('handles model error from viewer', async () => {
    const wrapper = open({}, false);
    await flushPromises();
    wrapper.findComponent(Viewer3D).vm.$emit('load-error', 'Failed to load model');
    await flushPromises();
    expect(bodyText()).toContain('Failed to load model');
  });

  it('handles error when starting AR session', async () => {
    const session = {
      addEventListener: vi.fn(),
      end: vi.fn().mockResolvedValue(undefined),
    };
    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: {
        isSessionSupported: vi.fn().mockResolvedValue(true),
        requestSession: vi.fn().mockRejectedValue(new Error('AR start failed')),
      },
    });
    open({}, false);
    await flushPromises();

    buttonByText('Ver en RA (Espacio Real)').click();
    await flushPromises();
    expect(bodyText()).toContain('AR start failed');
  });

  it('uses the fallback when AR startup rejects with a non-Error value', async () => {
    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: {
        isSessionSupported: vi.fn().mockResolvedValue(true),
        requestSession: vi.fn().mockRejectedValue('permission denied'),
      },
    });
    open({}, false);
    await flushPromises();

    buttonByText('Ver en RA (Espacio Real)').click();
    await flushPromises();
    expect(bodyText()).toContain('No se pudo iniciar la sesión de RA.');
  });

  it('handles case when startAR returns false', async () => {
    const session = {
      addEventListener: vi.fn(),
      end: vi.fn().mockResolvedValue(undefined),
    };
    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: {
        isSessionSupported: vi.fn().mockResolvedValue(true),
        requestSession: vi.fn().mockResolvedValue(session),
      },
    });
    open();
    await flushPromises();

    // When hasModel is false (using stubViewer), startAR will return false
    buttonByText('Ver en RA (Espacio Real)').click();
    await flushPromises();
    expect(bodyText()).toContain('No se pudo iniciar la sesión de RA. Revisa los permisos de cámara.');

    buttonByText('Volver a 3D').click();
    await flushPromises();
    expect(bodyText()).not.toContain('La sesión de realidad aumentada está activa');
  });

  it('shows fallback message when AR is not supported', async () => {
    stubXR(false);
    open({ product: makeProduct({ has3DModel: true }) });
    await flushPromises();
    expect(bodyText()).toContain('RA no disponible');
    expect(bodyText()).toContain('Tu dispositivo no admite RA');
  });

  it('shows fallback message when product has no model', async () => {
    stubXR(true);
    open({ product: makeProduct({ has3DModel: false, modelUrl: null }) });
    await flushPromises();
    expect(bodyText()).toContain('Sin modelo 3D disponible');
  });
});
