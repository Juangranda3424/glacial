import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { tracker } from './helpers/three-mock';

vi.mock('three', async () => (await import('./helpers/three-mock')).threeMock);
vi.mock('three/examples/jsm/controls/OrbitControls.js', async () => ({
  OrbitControls: (await import('./helpers/three-mock')).FakeControls,
}));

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
  FakeResizeObserver.instances = [];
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
    // Tomamos la ?ltima malla creada (parte del modelo) y le ponemos material en arreglo.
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
});
