import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authService from '../src/services/auth.service.js';
import {
    generateAccessToken,
    generateRefreshToken,
    verifyAccessToken,
} from '../src/services/jwt.service.js';
import { comparePassword } from '../src/services/hash.service.js';
import { userRepository } from '../src/repositories/user.repository.js';
import { personRepository } from '../src/repositories/person.repository.js';
import { roleRepository } from '../src/repositories/role.repository.js';
import { userRoleRepository } from '../src/repositories/user.role.respository.js';
import { buildProfile } from './fixtures.js';

vi.mock('../src/config/supabase.js', async () => {
    const m = await import('./supabase.mock.js');
    return { supabase: m.fakeSupabase };
});

const profile = buildProfile();

const safeUser = {
    id_usuario: profile.id_usuario,
    id_persona: profile.id_persona,
    username: profile.username,
    estado: true,
    fecha_creacion: profile.fecha_creacion,
};

const registerInput = {
    person: { identificacion: '1234567890', nombres: 'Ana', apellidos: 'Pérez' },
    username: 'ana',
    password: 'ClaveSegura123',
};

describe('auth.service.register', () => {
    it('rechaza el registro si el username ya existe', async () => {
        vi.spyOn(userRepository, 'usernameExists').mockResolvedValue(true);
        const createFull = vi.spyOn(userRepository, 'createFull');

        await expect(authService.register(registerInput)).rejects.toThrow(
            /usuario.*registrado/i
        );
        expect(createFull).not.toHaveBeenCalled();
    });

    it('rechaza el registro si no existe el rol CLIENTE', async () => {
        vi.spyOn(userRepository, 'usernameExists').mockResolvedValue(false);
        vi.spyOn(roleRepository, 'getByName').mockResolvedValue(null);

        await expect(authService.register(registerInput)).rejects.toThrow(
            'No existe el rol CLIENTE'
        );
    }, 10000);

    it('crea el usuario con rol CLIENTE y contraseña hasheada, y devuelve tokens', async () => {
        vi.spyOn(userRepository, 'usernameExists').mockResolvedValue(false);
        vi.spyOn(roleRepository, 'getByName').mockResolvedValue({
            id_rol: 'role-cliente',
            nombre: 'CLIENTE',
            estado: true,
            descripcion: null,
        });
        const createFull = vi.spyOn(userRepository, 'createFull').mockResolvedValue({
            ...profile,
            roles: [{ estado: true, rol: { id_rol: 'role-cliente', nombre: 'CLIENTE', estado: true } }],
        });

        const result = await authService.register(registerInput);

        expect(createFull).toHaveBeenCalledTimes(1);
        const arg = createFull.mock.calls[0]![0];
        expect(arg.roleIds).toEqual(['role-cliente']);
        expect(arg.username).toBe('ana');
        expect(await comparePassword('ClaveSegura123', arg.password_hash)).toBe(true);

        expect(verifyAccessToken(result.accessToken).type).toBe('access');
        expect(verifyAccessToken(result.accessToken).roles).toEqual(['CLIENTE']);
        expect(result.refreshToken).toBeTruthy();
    });
});

describe('auth.service.login', () => {
    it('rechaza credenciales inexistentes', async () => {
        vi.spyOn(userRepository, 'verifyCredentials').mockResolvedValue(null);

        await expect(authService.login('ana', 'mala')).rejects.toThrow('Credenciales inválidas');
    });

    it('rechaza usuarios inactivos', async () => {
        vi.spyOn(userRepository, 'verifyCredentials').mockResolvedValue({
            ...profile,
            estado: false,
        });

        await expect(authService.login('ana', 'ClaveSegura123')).rejects.toThrow(
            'Credenciales inválidas'
        );
    });

    it('devuelve access y refresh token para credenciales válidas', async () => {
        vi.spyOn(userRepository, 'verifyCredentials').mockResolvedValue(profile);

        const result = await authService.login('ana', 'ClaveSegura123');

        expect(verifyAccessToken(result.accessToken).sub).toBe(profile.id_usuario);
        expect(result.refreshToken).toBeTruthy();
    });
});

describe('auth.service.refreshAccessToken', () => {
    it('rechaza un access token usado como refresh', async () => {
        const access = generateAccessToken(profile);

        await expect(authService.refreshAccessToken(access)).rejects.toThrow('Token inválido');
    });

    it('rechaza si el usuario ya no existe', async () => {
        vi.spyOn(userRepository, 'getFull').mockResolvedValue(null);

        await expect(
            authService.refreshAccessToken(generateRefreshToken(profile))
        ).rejects.toThrow('Usuario no autorizado');
    });

    it('rechaza si el usuario fue desactivado', async () => {
        vi.spyOn(userRepository, 'getFull').mockResolvedValue({ ...profile, estado: false });

        await expect(
            authService.refreshAccessToken(generateRefreshToken(profile))
        ).rejects.toThrow('Usuario no autorizado');
    });

    it('emite un access token nuevo leyendo el usuario actual', async () => {
        vi.spyOn(userRepository, 'getFull').mockResolvedValue({
            ...profile,
            roles: [{ estado: true, rol: { id_rol: 'role-2', nombre: 'VENDEDOR', estado: true } }],
        });

        const result = await authService.refreshAccessToken(generateRefreshToken(profile));

        expect(verifyAccessToken(result.accessToken).roles).toEqual(['VENDEDOR']);
    });
});

describe('auth.service.changePassword', () => {
    it('guarda el hash y no la contraseña en claro', async () => {
        const changePasswordHash = vi
            .spyOn(userRepository, 'changePasswordHash')
            .mockResolvedValue(undefined);

        await authService.changePassword(safeUser.id_usuario, 'NuevaClave123');

        const [userId, hash] = changePasswordHash.mock.calls[0]!;
        expect(userId).toBe(safeUser.id_usuario);
        expect(hash).not.toBe('NuevaClave123');
        expect(await comparePassword('NuevaClave123', hash)).toBe(true);
    });
});

describe('auth.service.updateProfileService', () => {
    it('falla si el usuario no existe', async () => {
        vi.spyOn(userRepository, 'getById').mockResolvedValue(null);

        await expect(
            authService.updateProfileService('no-existe', { username: 'otro' })
        ).rejects.toThrow('Usuario no encontrado');
    });

    it('actualiza persona, usuario y contraseña cuando llegan', async () => {
        vi.spyOn(userRepository, 'getById').mockResolvedValue(safeUser);
        const updatePerson = vi
            .spyOn(personRepository, 'update')
            .mockResolvedValue(profile.persona);
        const updateUser = vi.spyOn(userRepository, 'update').mockResolvedValue(safeUser);
        const changePassword = vi
            .spyOn(userRepository, 'changePasswordHash')
            .mockResolvedValue(undefined);
        vi.spyOn(userRoleRepository, 'listByUser').mockResolvedValue([]);
        const assignMany = vi.spyOn(userRoleRepository, 'assignMany').mockResolvedValue([]);
        vi.spyOn(userRepository, 'getFull').mockResolvedValue(profile);

        const result = await authService.updateProfileService(safeUser.id_usuario, {
            username: 'ana2',
            estado: false,
            password: 'OtraClave123',
            person: { nombres: 'Ana María' },
        });

        expect(updatePerson).toHaveBeenCalledWith(safeUser.id_persona, { nombres: 'Ana María' });
        expect(updateUser).toHaveBeenCalledWith(safeUser.id_usuario, {
            username: 'ana2',
            estado: false,
        });
        expect(changePassword).toHaveBeenCalledTimes(1);
        expect(assignMany).not.toHaveBeenCalled();
        expect(result).toBe(profile);
    });

    it('desactiva los roles que ya no llegan y asigna los nuevos', async () => {
        vi.spyOn(userRepository, 'getById').mockResolvedValue(safeUser);
        vi.spyOn(userRoleRepository, 'listByUser').mockResolvedValue([
            {
                id_usuario_rol: 'ur-1',
                id_usuario: safeUser.id_usuario,
                id_rol: 'role-viejo',
                estado: true,
                fecha_asignacion: '2026-01-01T00:00:00.000Z',
                rol: { id_rol: 'role-viejo', nombre: 'VENDEDOR', estado: true, descripcion: null },
            },
        ]);
        const deactivate = vi.spyOn(userRoleRepository, 'deactivate').mockResolvedValue(undefined);
        const assignMany = vi
            .spyOn(userRoleRepository, 'assignMany')
            .mockResolvedValue([]);
        vi.spyOn(userRepository, 'getFull').mockResolvedValue(profile);

        await authService.updateProfileService(safeUser.id_usuario, {
            roleIds: ['role-nuevo'],
        });

        expect(deactivate).toHaveBeenCalledWith(safeUser.id_usuario, 'role-viejo');
        expect(assignMany).toHaveBeenCalledWith(safeUser.id_usuario, ['role-nuevo']);
    });

    it('no toca usuario ni roles si solo se actualiza la persona', async () => {
        vi.spyOn(userRepository, 'getById').mockResolvedValue(safeUser);
        vi.spyOn(personRepository, 'update').mockResolvedValue(profile.persona);
        const updateUser = vi.spyOn(userRepository, 'update');
        const listByUser = vi.spyOn(userRoleRepository, 'listByUser');
        vi.spyOn(userRepository, 'getFull').mockResolvedValue(profile);

        await authService.updateProfileService(safeUser.id_usuario, {
            person: { telefono: '0999999999' },
        });

        expect(updateUser).not.toHaveBeenCalled();
        expect(listByUser).not.toHaveBeenCalled();
    });
});

describe('auth.service consultas', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it('delega el listado con la paginación indicada', async () => {
        const list = vi.spyOn(userRepository, 'list').mockResolvedValue({
            data: [],
            page: 2,
            limit: 10,
            total: 0,
        });

        await authService.getAllUsersService({ page: 2, limit: 10, onlyActive: true });

        expect(list).toHaveBeenCalledWith({ page: 2, limit: 10, onlyActive: true });
    });

    it('delega la búsqueda del perfil por id', async () => {
        const getFull = vi.spyOn(userRepository, 'getFull').mockResolvedValue(profile);

        await expect(authService.getProfileByIdService('x')).resolves.toBe(profile);
        expect(getFull).toHaveBeenCalledWith('x');
    });
});

describe('auth.service.register - validaciones de persona', () => {
    it('rechaza si la identificación ya existe', async () => {
        vi.spyOn(userRepository, 'usernameExists').mockResolvedValue(false);
        vi.spyOn(personRepository, 'getByIdentification').mockResolvedValue({
            id_persona: 'p1',
            identificacion: '1234567890',
            nombres: 'Otra',
            apellidos: 'Persona',
            correo: null,
            telefono: null,
            direccion: null,
            estado: true,
        });

        await expect(authService.register(registerInput)).rejects.toThrow(/identificaci.*registrada/i);
    });

    it('rechaza si el correo ya existe', async () => {
        vi.spyOn(userRepository, 'usernameExists').mockResolvedValue(false);
        vi.spyOn(personRepository, 'getByIdentification').mockResolvedValue(null);
        vi.spyOn(personRepository, 'getByEmail').mockResolvedValue({
            id_persona: 'p2',
            identificacion: '9999999999',
            nombres: 'Otra',
            apellidos: 'Persona',
            correo: 'ana@example.com',
            telefono: null,
            direccion: null,
            estado: true,
        });

        await expect(
            authService.register({
                ...registerInput,
                person: { ...registerInput.person, correo: 'ana@example.com' },
            })
        ).rejects.toThrow(/correo.*registrado/i);
    });


    it('permite registro cuando el correo no está duplicado', async () => {
        vi.spyOn(userRepository, 'usernameExists').mockResolvedValue(false);
        vi.spyOn(personRepository, 'getByIdentification').mockResolvedValue(null);
        vi.spyOn(personRepository, 'getByEmail').mockResolvedValue(null);
        vi.spyOn(roleRepository, 'getByName').mockResolvedValue({
            id_rol: 'role-cliente',
            nombre: 'CLIENTE',
            estado: true,
            descripcion: null,
        });
        vi.spyOn(userRepository, 'createFull').mockResolvedValue({
            ...profile,
            roles: [{ estado: true, rol: { id_rol: 'role-cliente', nombre: 'CLIENTE', estado: true } }],
        });

        const result = await authService.register({
            ...registerInput,
            person: { ...registerInput.person, correo: 'ana@example.com' },
        });

        expect(result.accessToken).toBeTruthy();
    });
});

describe('auth.service.createUserByAdmin', () => {
    const adminInput = {
        person: { identificacion: '1234567890', nombres: 'Ana', apellidos: 'Pérez' },
        username: 'ana_admin',
        password: 'ClaveSegura123',
        roleId: 'role-admin',
    };

    it('rechaza si el username ya existe', async () => {
        vi.spyOn(userRepository, 'usernameExists').mockResolvedValue(true);

        await expect(authService.createUserByAdmin(adminInput)).rejects.toThrow(/usuario.*registrado/i);
    });

    it('rechaza si el rol no existe', async () => {
        vi.spyOn(userRepository, 'usernameExists').mockResolvedValue(false);
        vi.spyOn(personRepository, 'getByIdentification').mockResolvedValue(null);
        vi.spyOn(roleRepository, 'getById').mockResolvedValue(null);

        await expect(authService.createUserByAdmin(adminInput)).rejects.toThrow(/rol seleccionado no es v/i);
    });

    it('rechaza si el rol está inactivo', async () => {
        vi.spyOn(userRepository, 'usernameExists').mockResolvedValue(false);
        vi.spyOn(personRepository, 'getByIdentification').mockResolvedValue(null);
        vi.spyOn(roleRepository, 'getById').mockResolvedValue({
            id_rol: 'role-admin',
            nombre: 'ADMIN',
            estado: false,
            descripcion: null,
        });

        await expect(authService.createUserByAdmin(adminInput)).rejects.toThrow(/rol seleccionado no es v/i);
    });

    it('crea el usuario con el rol indicado', async () => {
        vi.spyOn(userRepository, 'usernameExists').mockResolvedValue(false);
        vi.spyOn(personRepository, 'getByIdentification').mockResolvedValue(null);
        vi.spyOn(roleRepository, 'getById').mockResolvedValue({
            id_rol: 'role-admin',
            nombre: 'ADMIN',
            estado: true,
            descripcion: null,
        });
        const createFull = vi.spyOn(userRepository, 'createFull').mockResolvedValue({
            ...profile,
            username: 'ana_admin',
            roles: [{ estado: true, rol: { id_rol: 'role-admin', nombre: 'ADMIN', estado: true } }],
        });

        const result = await authService.createUserByAdmin(adminInput);

        expect(createFull).toHaveBeenCalledTimes(1);
        const arg = createFull.mock.calls[0][0];
        expect(arg.roleIds).toEqual(['role-admin']);
        expect(arg.username).toBe('ana_admin');
        expect(await comparePassword('ClaveSegura123', arg.password_hash)).toBe(true);
        expect(result.username).toBe('ana_admin');
    });
});

describe('auth.service.updateProfileService - protección de último admin', () => {
    const adminRole = { id_rol: 'role-admin', nombre: 'ADMIN', estado: true, descripcion: null };

    it('impide desactivar al único administrador activo', async () => {
        vi.spyOn(userRepository, 'getById').mockImplementation(async (id) => {
            if (id === safeUser.id_usuario) return safeUser;
            return null;
        });
        vi.spyOn(roleRepository, 'getByName').mockResolvedValue(adminRole);
        vi.spyOn(userRoleRepository, 'listUserIdsByRole').mockResolvedValue([safeUser.id_usuario]);

        await expect(
            authService.updateProfileService(safeUser.id_usuario, { estado: false })
        ).rejects.toThrow(/administrador activo/i);
    });

    it('permite desactivar un admin si existe otro admin activo', async () => {
        const otherId = '99999999-9999-9999-9999-999999999999';
        vi.spyOn(userRepository, 'getById').mockImplementation(async (id) => {
            if (id === safeUser.id_usuario) return safeUser;
            if (id === otherId) return { ...safeUser, id_usuario: otherId, estado: true };
            return null;
        });
        vi.spyOn(roleRepository, 'getByName').mockResolvedValue(adminRole);
        vi.spyOn(userRoleRepository, 'listUserIdsByRole').mockResolvedValue([safeUser.id_usuario, otherId]);
        vi.spyOn(userRepository, 'update').mockResolvedValue({ ...safeUser, estado: false });
        vi.spyOn(userRepository, 'getFull').mockResolvedValue({ ...profile, estado: false });

        const result = await authService.updateProfileService(safeUser.id_usuario, { estado: false });

        expect(result.estado).toBe(false);
    });

    it('impide quitar el rol ADMIN al único administrador activo', async () => {
        vi.spyOn(userRepository, 'getById').mockResolvedValue(safeUser);
        vi.spyOn(roleRepository, 'getByName').mockResolvedValue(adminRole);
        vi.spyOn(userRoleRepository, 'hasRole').mockResolvedValue(true);
        vi.spyOn(userRoleRepository, 'listUserIdsByRole').mockResolvedValue([safeUser.id_usuario]);

        await expect(
            authService.updateProfileService(safeUser.id_usuario, { roleIds: ['role-vendedor'] })
        ).rejects.toThrow(/administrador activo/i);
    });

    it('permite cambiar roles cuando el admin no es el último activo', async () => {
        const otherId = '99999999-9999-9999-9999-999999999999';
        vi.spyOn(userRepository, 'getById').mockImplementation(async (id) => {
            if (id === safeUser.id_usuario) return safeUser;
            if (id === otherId) return { ...safeUser, id_usuario: otherId, estado: true };
            return null;
        });
        vi.spyOn(roleRepository, 'getByName').mockResolvedValue(adminRole);
        vi.spyOn(userRoleRepository, 'hasRole').mockResolvedValue(true);
        vi.spyOn(userRoleRepository, 'listUserIdsByRole').mockResolvedValue([safeUser.id_usuario, otherId]);
        vi.spyOn(userRoleRepository, 'listByUser').mockResolvedValue([
            {
                id_usuario_rol: 'ur-1',
                id_usuario: safeUser.id_usuario,
                id_rol: 'role-admin',
                estado: true,
                fecha_asignacion: '2026-01-01T00:00:00.000Z',
                rol: { id_rol: 'role-admin', nombre: 'ADMIN', estado: true, descripcion: null },
            },
        ]);
        const deactivate = vi.spyOn(userRoleRepository, 'deactivate').mockResolvedValue(undefined);
        const assignMany = vi.spyOn(userRoleRepository, 'assignMany').mockResolvedValue([]);
        vi.spyOn(userRepository, 'getFull').mockResolvedValue(profile);

        await authService.updateProfileService(safeUser.id_usuario, { roleIds: ['role-vendedor'] });

        expect(deactivate).toHaveBeenCalledWith(safeUser.id_usuario, 'role-admin');
        expect(assignMany).toHaveBeenCalledWith(safeUser.id_usuario, ['role-vendedor']);
    });

    it('no bloquea por admin cuando el rol ADMIN no existe', async () => {
        vi.spyOn(userRepository, 'getById').mockResolvedValue(safeUser);
        vi.spyOn(roleRepository, 'getByName').mockResolvedValue(null);
        vi.spyOn(userRepository, 'update').mockResolvedValue({ ...safeUser, estado: false });
        vi.spyOn(userRepository, 'getFull').mockResolvedValue({ ...profile, estado: false });

        const result = await authService.updateProfileService(safeUser.id_usuario, { estado: false });

        expect(result.estado).toBe(false);
    });

    it('no bloquea cambio de roles cuando el usuario no es admin actual', async () => {
        vi.spyOn(userRepository, 'getById').mockResolvedValue(safeUser);
        vi.spyOn(roleRepository, 'getByName').mockResolvedValue(adminRole);
        vi.spyOn(userRoleRepository, 'hasRole').mockResolvedValue(false);
        vi.spyOn(userRoleRepository, 'listByUser').mockResolvedValue([]);
        const assignMany = vi.spyOn(userRoleRepository, 'assignMany').mockResolvedValue([]);
        vi.spyOn(userRepository, 'getFull').mockResolvedValue(profile);

        await authService.updateProfileService(safeUser.id_usuario, { roleIds: ['role-vendedor'] });

        expect(assignMany).toHaveBeenCalledWith(safeUser.id_usuario, ['role-vendedor']);
    });

    it('permite desactivar si el usuario admin no está en la lista asignada', async () => {
        vi.spyOn(userRepository, 'getById').mockResolvedValue(safeUser);
        vi.spyOn(roleRepository, 'getByName').mockResolvedValue(adminRole);
        vi.spyOn(userRoleRepository, 'listUserIdsByRole').mockResolvedValue(['other-admin-id']);
        vi.spyOn(userRepository, 'update').mockResolvedValue({ ...safeUser, estado: false });
        vi.spyOn(userRepository, 'getFull').mockResolvedValue({ ...profile, estado: false });

        const result = await authService.updateProfileService(safeUser.id_usuario, { estado: false });

        expect(result.estado).toBe(false);
    });

    it('cuenta solo admins activos al validar el último admin', async () => {
        const otherId = '99999999-9999-9999-9999-999999999999';
        vi.spyOn(userRepository, 'getById').mockImplementation(async (id) => {
            if (id === safeUser.id_usuario) return safeUser;
            if (id === otherId) return { ...safeUser, id_usuario: otherId, estado: false };
            return null;
        });
        vi.spyOn(roleRepository, 'getByName').mockResolvedValue(adminRole);
        vi.spyOn(userRoleRepository, 'listUserIdsByRole').mockResolvedValue([safeUser.id_usuario, otherId]);

        await expect(
            authService.updateProfileService(safeUser.id_usuario, { estado: false })
        ).rejects.toThrow(/administrador activo/i);
    });

    it('conserva roles asignados que siguen presentes', async () => {
        vi.spyOn(userRepository, 'getById').mockResolvedValue(safeUser);
        vi.spyOn(roleRepository, 'getByName').mockResolvedValue(adminRole);
        vi.spyOn(userRoleRepository, 'hasRole').mockResolvedValue(false);
        vi.spyOn(userRoleRepository, 'listByUser').mockResolvedValue([
            {
                id_usuario_rol: 'ur-1',
                id_usuario: safeUser.id_usuario,
                id_rol: 'role-vendedor',
                estado: true,
                fecha_asignacion: '2026-01-01T00:00:00.000Z',
                rol: { id_rol: 'role-vendedor', nombre: 'VENDEDOR', estado: true, descripcion: null },
            },
        ]);
        const deactivate = vi.spyOn(userRoleRepository, 'deactivate').mockResolvedValue(undefined);
        const assignMany = vi.spyOn(userRoleRepository, 'assignMany').mockResolvedValue([]);
        vi.spyOn(userRepository, 'getFull').mockResolvedValue(profile);

        await authService.updateProfileService(safeUser.id_usuario, { roleIds: ['role-vendedor'] });

        expect(deactivate).not.toHaveBeenCalled();
        expect(assignMany).toHaveBeenCalledWith(safeUser.id_usuario, ['role-vendedor']);
    });
});
