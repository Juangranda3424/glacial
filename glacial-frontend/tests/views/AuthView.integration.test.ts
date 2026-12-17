import { beforeEach, describe, expect, it } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import AuthView from '@/views/AuthView.vue';
import { app, signOut } from '@/stores/app';
import { Fail, FetchMock } from '../helpers/fetch-mock';
import { mockBackend } from '../helpers/fixtures';
import { resetStore } from '../helpers/dom';

let mock: FetchMock;

beforeEach(() => {
  resetStore();
  mock = mockBackend('CLIENTE').install();
});

async function fill(wrapper: ReturnType<typeof mount>, values: { name?: string; id?: string; email?: string; password?: string }) {
  if (values.name !== undefined) await wrapper.find('#auth-name').setValue(values.name);
  if (values.id !== undefined) await wrapper.find('#auth-identification').setValue(values.id);
  if (values.email !== undefined) await wrapper.find('#auth-email').setValue(values.email);
  if (values.password !== undefined) await wrapper.find('input[type="password"]').setValue(values.password);
}

describe('AuthView (integration)', () => {
  it('starts in login mode with only email and password fields', () => {
    const wrapper = mount(AuthView);
    expect(wrapper.text()).toContain('Bienvenido de vuelta');
    expect(wrapper.text()).toContain('Ingresa para continuar con tu operación.');
    expect(wrapper.text()).toContain('Ingresar al sistema');
    expect(wrapper.text()).toContain('Inventario vivo');
    expect(wrapper.text()).toContain('Catálogo 3D / RA');
    expect(wrapper.find('#auth-name').exists()).toBe(false);
    expect(wrapper.find('#auth-identification').exists()).toBe(false);
    expect(wrapper.find('#auth-email').exists()).toBe(true);
  });

  it('toggles between login and signup, clearing messages', async () => {
    const wrapper = mount(AuthView);
    await fill(wrapper, { email: 'a@b.c', password: 'short' });
    await wrapper.find('form').trigger('submit');
    expect(wrapper.text()).toContain('La contraseña debe tener al menos 8 caracteres.');

    await wrapper.find('.auth-switch').trigger('click');
    expect(wrapper.text()).toContain('Crea tu cuenta');
    expect(wrapper.text()).toContain('Las cuentas nuevas comienzan como Cliente.');
    expect(wrapper.text()).toContain('Crear cuenta');
    expect(wrapper.text()).not.toContain('La contraseña debe tener al menos 8 caracteres.');
    expect(wrapper.find('#auth-name').exists()).toBe(true);
    expect(wrapper.find('#auth-identification').exists()).toBe(true);
    expect(wrapper.find('.auth-switch').text()).toBe('Ya tengo una cuenta. Iniciar sesión');

    await wrapper.find('.auth-switch').trigger('click');
    expect(wrapper.text()).toContain('Bienvenido de vuelta');
    expect(wrapper.find('.auth-switch').text()).toBe('¿Aún no tienes una cuenta? Regístrate');
  });

  it('logs in against the auth service and stores the session', async () => {
    const wrapper = mount(AuthView);
    await fill(wrapper, { email: 'ana@x.com', password: 'password123' });

    await wrapper.find('form').trigger('submit');
    expect(wrapper.find('button[type="submit"]').text()).toContain('Procesando...');
    await flushPromises();

    expect(mock.callsTo('POST', '/api/auth/login')[0]!.body).toEqual({ username: 'ana@x.com', password: 'password123' });
    expect(app.session).toEqual({ access_token: 'tok-login' });
    expect(app.profile?.role).toBe('cliente');
    expect(wrapper.find('.p-message-error, [data-p="error"]').exists()).toBe(false);
    expect(wrapper.find('button[type="submit"]').text()).toContain('Ingresar al sistema');
    await signOut();
  });

  it('shows the API error when the login is rejected', async () => {
    mock.on('POST', '/api/auth/login', new Fail(401, { message: 'Credenciales incorrectas' }));
    const wrapper = mount(AuthView);
    await fill(wrapper, { email: 'ana@x.com', password: 'wrongpassword' });
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(wrapper.text()).toContain('Credenciales incorrectas');
    expect(app.session).toBeNull();
  });

  it('validates the identification length in signup before calling the API', async () => {
    const wrapper = mount(AuthView);
    await wrapper.find('.auth-switch').trigger('click');
    await fill(wrapper, { name: 'Ana Torres', id: '123', email: 'ana@x.com', password: 'password123' });
    await wrapper.find('form').trigger('submit');
    expect(wrapper.text()).toContain('La identificación debe tener al menos 5 caracteres.');
    expect(mock.callsTo('POST', '/api/auth/register')).toHaveLength(0);
  });

  it('registers a new account and reports success', async () => {
    const wrapper = mount(AuthView);
    await wrapper.find('.auth-switch').trigger('click');
    await fill(wrapper, { name: 'Ana Torres', id: '1712345678', email: 'ana@x.com', password: 'password123' });
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(mock.callsTo('POST', '/api/auth/register')[0]!.body).toMatchObject({
      username: 'ana@x.com',
      person: { identificacion: '1712345678', nombres: 'Ana', apellidos: 'Torres' },
    });
    expect(wrapper.text()).toContain('Cuenta creada. Bienvenido.');
    expect(app.session).not.toBeNull();
    await signOut();
  });

  it('shows signup errors returned by the API', async () => {
    mock.on('POST', '/api/auth/register', new Fail(409, { message: 'El usuario ya existe' }));
    const wrapper = mount(AuthView);
    await wrapper.find('.auth-switch').trigger('click');
    await fill(wrapper, { name: 'Ana Torres', id: '1712345678', email: 'ana@x.com', password: 'password123' });
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(wrapper.text()).toContain('El usuario ya existe');
  });
});
