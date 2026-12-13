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
            'El usuario ya está registrado'
        );
        expect(createFull).not.toHaveBeenCalled();
    });

    it('rechaza el registro si no existe el rol CLIENTE', async () => {
        vi.spyOn(userRepository, 'usernameExists').mockResolvedValue(false);
        vi.spyOn(roleRepository, 'getByName').mockResolvedValue(null);

        await expect(authService.register(registerInput)).rejects.toThrow(
            'No existe el rol CLIENTE'
        );
    });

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
