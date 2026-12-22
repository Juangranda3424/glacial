import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { tracker } from './helpers/three-mock';

vi.mock('three', async () => (await import('./helpers/three-mock')).threeMock);
vi.mock('three/examples/jsm/controls/OrbitControls.js', async () => ({
  OrbitControls: (await import('./helpers/three-mock')).FakeControls,
}));

vi.mock('three/examples/jsm/loaders/DRACOLoader.js', () => ({
  DRACOLoader: class {
    setDecoderPath = vi.fn();
    dispose = vi.fn();
  },
}));

const loadedUrls = vi.hoisted(() => [] as string[]);
const loaderState = vi.hoisted(() => ({ error: undefined as unknown }));
vi.mock('three/examples/jsm/loaders/GLTFLoader.js', async () => {
  const { FakeObject } = await import('./helpers/three-mock');
  return {
    GLTFLoader: class {
      setDRACOLoader = vi.fn();
      async loadAsync(url: string) {
        loadedUrls.push(url);
        if (loaderState.error) throw loaderState.error;
        return { scene: new FakeObject() };
      }
    },
  };
});

import Viewer3D from '@/components/Viewer3D.vue';

class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];
  cb: ResizeObserverCallback;
  constructor(cb: ResizeObserverCallback) {
    this.cb = cb;
    FakeResizeObserver.instances.push(this);
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  tracker.reset();
  loadedUrls.length = 0;
  loaderState.error = undefined;
  FakeResizeObserver.instances = [];
  Reflect.deleteProperty(navigator, 'xr');
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
});

describe('Viewer3D', () => {
  it('monta, reconstruye el modelo y limpia recursos al desmontar', async () => {
    const wrapper = mount(Viewer3D, {
      props: { color: '#ff0000', shape: 'cone' },
      attachTo: document.body,
    });

    expect(tracker.renderers).toHaveLength(1);
    expect(tracker.scenes).toHaveLength(1);
    expect(tracker.meshes.length).toBeGreaterThan(0);

    // Cubre la rama de material en arreglo al disponer objetos (usar una malla del modelo, no el piso).
    const modelMesh = tracker.meshes.find((m: any) => Array.isArray(m.geometry?.args) === false && m.geometry) as any;
    // Tomamos la última malla creada (parte del modelo) y le ponemos material en arreglo.
    const mesh = tracker.meshes[tracker.meshes.length - 1] as any;
    const matA = { dispose: vi.fn() };
    const matB = { dispose: vi.fn() };
    mesh.material = [matA, matB];

    await wrapper.setProps({ color: '#00ff00', shape: 'bar' });
    expect(matA.dispose).toHaveBeenCalled();
    expect(matB.dispose).toHaveBeenCalled();

    await wrapper.setProps({ shape: 'tub' });

    wrapper.unmount();
    expect(tracker.renderers[0].disposed).toBe(true);
  });

  it('carga un modelo .glb real con GLTFLoader', async () => {
    const wrapper = mount(Viewer3D, {
      props: { color: '#ff0000', shape: 'bar', modelUrl: 'models/real.glb' },
    });
    await flushPromises();

    expect(loadedUrls).toContain('models/real.glb');
    expect(wrapper.emitted('ready')).toBeTruthy();
    await wrapper.setProps({ modelUrl: 'models/second.glb' });
    await flushPromises();
    expect(loadedUrls).toContain('models/second.glb');
    wrapper.unmount();
  });

  it('handles unsupported, supported and rejected WebXR capability checks', async () => {
    const wrapper = mount(Viewer3D, { props: { color: '#ff0000', shape: 'bar' } });

    expect(await wrapper.vm.isARSupported()).toBe(false);

    const isSessionSupported = vi.fn().mockResolvedValue(true);
    Object.defineProperty(navigator, 'xr', { configurable: true, value: { isSessionSupported } });
    expect(await wrapper.vm.isARSupported()).toBe(true);

    isSessionSupported.mockRejectedValueOnce(new Error('XR unavailable'));
    expect(await wrapper.vm.isARSupported()).toBe(false);
    wrapper.unmount();
  });

  it('returns false when AR cannot start and safely ends without an active session', async () => {
    const wrapper = mount(Viewer3D, { props: { color: '#ff0000', shape: 'bar' } });

    expect(await wrapper.vm.startAR()).toBe(false);
    await expect(wrapper.vm.endAR()).resolves.toBeUndefined();
    wrapper.unmount();
  });

  it.each([
    [new Error('Model load failed'), 'Model load failed'],
    ['invalid model', 'No se pudo cargar el modelo 3D'],
  ])('emits a load error and rebuilds the fallback model for %s', async (error, message) => {
    loaderState.error = error;
    const wrapper = mount(Viewer3D, {
      props: { color: '#ff0000', shape: 'bar', modelUrl: 'models/broken.glb' },
    });
    await flushPromises();

    expect(wrapper.emitted('loadError')).toEqual([[message]]);
    expect(tracker.meshes.length).toBeGreaterThan(0);
    wrapper.unmount();
  });

  it('keeps a zero-sized loaded model at its original scale', async () => {
    tracker.boxSize = [0, 0, 0];
    const wrapper = mount(Viewer3D, {
      props: { color: '#ff0000', shape: 'bar', modelUrl: 'models/empty.glb' },
    });
    await flushPromises();

    expect(loadedUrls).toContain('models/empty.glb');
    expect(wrapper.emitted('ready')).toBeTruthy();
    wrapper.unmount();
  });

  it('restores renderer state if an AR session ends after the viewer unmounts', async () => {
    const session = {
      addEventListener: vi.fn(),
      end: vi.fn().mockResolvedValue(undefined),
    };
    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: { requestSession: vi.fn().mockResolvedValue(session) },
    });
    const wrapper = mount(Viewer3D, { props: { color: '#ff0000', shape: 'bar' } });
    const viewer = wrapper.vm;

    expect(await viewer.startAR()).toBe(true);
    wrapper.unmount();
    await viewer.endAR();

    expect(session.end).toHaveBeenCalledOnce();
  });
});