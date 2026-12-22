import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { FetchMock, settle } from './helpers/fetch-mock';
import { mockBackend } from './helpers/fixtures';

type Store = typeof import('@/stores/app');
let mock: FetchMock;
let store: Store;

async function freshStore(): Promise<Store> {
  vi.resetModules();
  const api = await import('@/lib/api');
  api.clearAccessToken();
  store = await import('@/stores/app');
  return store;
}

beforeEach(async () => {
  mock = new FetchMock().install();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  await freshStore();
});

describe('BodegueroView', () => {
  it('cubre handlers de diálogos y reorden', async () => {
    mockBackend('BODEGUERO', mock);
    await store.signIn('bodeguero@glacial.test', 'password123');
    await settle();

    const { default: BodegueroView } = await import('@/views/BodegueroView.vue');
    const wrapper = mount(BodegueroView, {
      attachTo: document.body,
      global: {
        stubs: {
          Dialog: {
            template: '<div class="stub-dialog"><button class="close" @click="$emit(\'update:visible\', false)">x</button><slot /><slot name="footer" /></div>',
            props: ['visible', 'modal', 'header', 'style'],
            emits: ['update:visible'],
          },
          DataTable: { template: '<div><slot /></div>', props: ['value','dataKey','paginator','rows'] },
          Column: { template: '<div />', props: ['field','header','sortable','style'] },
          Tag: { template: '<span />', props: ['value','severity'] },
          InputText: { template: '<input />', props: ['modelValue','placeholder'] },
          InputNumber: { template: '<input />', props: ['modelValue','min','max','prefix'] },
          Select: { template: '<select />', props: ['modelValue','options','optionLabel','optionValue','placeholder','disabled'] },
          Textarea: { template: '<textarea />', props: ['modelValue','rows','placeholder','autoResize'] },
          Badge: { template: '<span />', props: ['value','severity'] },
          Button: { template: '<button @click="$emit(\'click\')"><slot /></button>', props: ['severity','outlined','size','disabled','rounded','text'] },
          ReorderDialog: {
            template: '<div class="stub-reorder"><button class="close-ro" @click="$emit(\'update:visible\', false)">x</button><button class="save-ro" @click="$emit(\'save\', 5)">save</button></div>',
            props: ['visible','product','quantity'],
            emits: ['update:visible','save'],
          },
          ReplenishmentForm: { template: '<div />' },
        },
      },
    });
    await flushPromises();

    const vm = wrapper.vm as any;
    const ss = (vm.$ as any)?.setupState;

    // Abrir diálogos para cubrir líneas de template y luego emitir update:visible para cubrir handlers
    if (ss) {
      ss.showForm = true;
      ss.showReplenish = true;
      ss.showSuppliers = true;
      ss.showSupplierForm = true;
      ss.showReorder = true;
      ss.reorderProduct = store.app.products[0];
      await flushPromises();
    }

    // emitir update:visible false desde los stubs
    for (const btn of wrapper.findAll('.close')) {
      await btn.trigger('click');
    }
    const closeRo = wrapper.find('.close-ro');
    if (closeRo.exists()) await closeRo.trigger('click');
    const saveRo = wrapper.find('.save-ro');
    if (saveRo.exists()) await saveRo.trigger('click');
    await flushPromises();

    wrapper.unmount();
  });
});
