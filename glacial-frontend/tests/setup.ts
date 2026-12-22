import { config, enableAutoUnmount } from '@vue/test-utils';
import PrimeVue from 'primevue/config';
import ToastService from 'primevue/toastservice';
import { afterEach, vi } from 'vitest';

config.global.plugins = [[PrimeVue, { ripple: false }], ToastService];

// jsdom lacks these browser APIs used by PrimeVue / the 3D viewer.
if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!('ResizeObserver' in globalThis)) {
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = ResizeObserverStub;
}

// Unmount every wrapper (and its teleported dialogs) after each test.
enableAutoUnmount(afterEach);

afterEach(() => {
  vi.useRealTimers();
});
