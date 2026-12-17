import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { FakeRenderer, threeMock, tracker } from '../helpers/three-mock';

vi.mock('three', async () => {
  const mod = await import('../helpers/three-mock');
  return mod.threeMock;
});
vi.mock('three/examples/jsm/controls/OrbitControls.js', async () => {
  const mod = await import('../helpers/three-mock');
  return { OrbitControls: mod.FakeControls };
});

import Viewer3D from '@/components/Viewer3D.vue';

let frames: Array<() => void>;
let resizeCallbacks: Array<() => void>;
let disconnects: number;

beforeEach(() => {
  tracker.reset();
  frames = [];
  resizeCallbacks = [];
  disconnects = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: () => void) => {
    frames.push(cb);
    return frames.length;
  });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: () => void) {
        resizeCallbacks.push(cb);
      }
      observe() {}
      disconnect() {
        disconnects++;
      }
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

function runFrame() {
  const cb = frames.shift();
  cb?.();
}

describe('Viewer3D', () => {
  it('configures a renderer, scene and orbit controls and mounts the canvas', () => {
    const wrapper = mount(Viewer3D, { props: { color: '#ff0000', shape: 'tub' }, attachTo: document.body });

    const renderer = tracker.renderers[0]!;
    expect(wrapper.find('canvas').exists()).toBe(true);
    expect(wrapper.element.contains(renderer.domElement)).toBe(true);
    expect(renderer.domElement.style.display).toBe('block');
    expect(renderer.options).toEqual({ antialias: true, alpha: true });
    expect(renderer.shadowMap.enabled).toBe(true);
    expect(renderer.toneMappingExposure).toBe(1.15);
    expect(renderer.pixelRatio).toBeLessThanOrEqual(2);

    const controls = tracker.controls[0]!;
    expect(controls).toMatchObject({ enablePan: false, enableDamping: true, minDistance: 3, maxDistance: 8 });
    // scene: ambient + key light + fill light + shadow plane + float group with the model
    expect(tracker.scenes[0]!.children).toHaveLength(5);
  });

  it('renders frames, updates controls and emits ready once', () => {
    const wrapper = mount(Viewer3D, { props: { color: '#00ff00', shape: 'cone' } });
    const renderer = tracker.renderers[0]!;

    runFrame();
    runFrame();

    expect(renderer.rendered).toBe(3); // first frame on mount + 2 scheduled
    expect(tracker.controls[0]!.updates).toBe(3);
    expect(wrapper.emitted('ready')).toHaveLength(1);
  });

  it.each([
    ['tub', 8],
    ['cone', 4],
    ['bar', 2],
  ] as const)('builds the %s model with %i meshes', (shape, meshes) => {
    tracker.meshes = [];
    mount(Viewer3D, { props: { color: '#123456', shape } });
    // 1 shadow plane + model meshes
    expect(tracker.meshes).toHaveLength(meshes + 1);
  });

  it('rebuilds and disposes the model when color or shape change', async () => {
    const wrapper = mount(Viewer3D, { props: { color: '#111111', shape: 'tub' } });
    const before = tracker.meshes.length;

    await wrapper.setProps({ shape: 'bar' });

    expect(tracker.disposed.geometry).toBe(8);
    expect(tracker.disposed.material).toBe(8);
    expect(tracker.meshes.length).toBe(before + 2);
    expect(tracker.scenes[0]!.children).toHaveLength(5);

    await wrapper.setProps({ color: '#222222' });
    expect(tracker.meshes.length).toBe(before + 4);
  });

  it('resizes the renderer to the container and ignores empty containers', () => {
    const wrapper = mount(Viewer3D, { props: { color: '#111111', shape: 'tub' } });
    const renderer = tracker.renderers[0]!;
    expect(renderer.size).toBeNull(); // jsdom containers have no size

    Object.defineProperty(wrapper.element, 'clientWidth', { configurable: true, value: 400 });
    Object.defineProperty(wrapper.element, 'clientHeight', { configurable: true, value: 200 });
    resizeCallbacks[0]!();

    expect(renderer.size).toEqual([400, 200]);
  });

  it('cleans up on unmount', () => {
    const wrapper = mount(Viewer3D, { props: { color: '#111111', shape: 'tub' }, attachTo: document.body });
    const renderer = tracker.renderers[0]!;
    runFrame();

    wrapper.unmount();

    expect(renderer.disposed).toBe(true);
    expect(renderer.domElement.isConnected).toBe(false);
    expect(tracker.controls[0]!.disposed).toBe(true);
    expect(disconnects).toBe(1);
    expect(globalThis.cancelAnimationFrame).toHaveBeenCalled();
    expect(tracker.disposed.geometry).toBe(8);

    // Pending animation frames do nothing after disposal.
    const rendered = renderer.rendered;
    runFrame();
    expect(renderer.rendered).toBe(rendered);
  });

  it('exposes the mocked three module surface used by the component', () => {
    expect(new threeMock.WebGLRenderer({})).toBeInstanceOf(FakeRenderer);
  });
});
