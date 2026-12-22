import { beforeEach, describe, expect, it } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import UserMenu from '@/components/UserMenu.vue';
import { app } from '@/stores/app';
import { FetchMock, NO_CONTENT } from '../helpers/fetch-mock';
import { bodyText, buttonByText, loginState, resetStore } from '../helpers/dom';

beforeEach(() => {
  resetStore();
});

describe('UserMenu', () => {
  it('renders nothing without a profile', () => {
    const wrapper = mount(UserMenu);
    expect(wrapper.find('.user-menu').exists()).toBe(false);
  });

  it('shows the initial, role and name of the logged-in user', () => {
    loginState('gerente', 'ana torres');
    const wrapper = mount(UserMenu);
    expect(wrapper.find('.user-initial').text()).toBe('A');
    expect(wrapper.find('.user-role').text()).toBe('Gerente de Operaciones');
    expect(wrapper.find('.user-name').text()).toBe('ana torres');
    expect(wrapper.find('.icon-badge').exists()).toBe(false);
  });

  it('shows the unread notification badge, capped at 9+', async () => {
    loginState('cliente');
    const note = (id: string) => ({ id, user_id: 'u', title: 't', message: 'm', category: 'sistema' as const, priority: 'normal' as const, is_read: false, created_at: '' });
    app.notifications = [note('1'), note('2'), note('3')];
    const wrapper = mount(UserMenu);
    expect(wrapper.find('.icon-badge').text()).toBe('3');

    app.notifications = Array.from({ length: 12 }, (_, i) => note(String(i)));
    await flushPromises();
    expect(wrapper.find('.icon-badge').text()).toBe('9+');
  });

  it('opens the popover with the account details and signs out', async () => {
    const mock = new FetchMock().install().on('POST', '/api/auth/logout', NO_CONTENT);
    loginState('vendedor', 'Vera Vende');
    const wrapper = mount(UserMenu, { attachTo: document.body });

    await wrapper.find('.user-trigger').trigger('click');
    await flushPromises();
    expect(bodyText()).toContain('ana@x.com');
    expect(bodyText()).toContain('Vendedor');

    buttonByText('Cerrar sesión').click();
    await flushPromises();

    expect(mock.callsTo('POST', '/api/auth/logout')).toHaveLength(1);
    expect(app.profile).toBeNull();
    expect(app.session).toBeNull();
  });

  it('exposes safe fallbacks when no profile is available', async () => {
    loginState('cliente', '');
    app.profile!.full_name = '';
    const wrapper = mount(UserMenu);
    expect(wrapper.find('.user-initial').text()).toBe('');

    app.profile = null;
    await flushPromises();
    const vm = wrapper.vm as unknown as { initial: string; roleLabel: string };
    expect(vm.initial).toBe('');
    expect(vm.roleLabel).toBe('');
  });
});
