import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calls, opArgs, resetSupabase, setHandler } from './supabase.mock.js';
import { userRepository } from '../src/repositories/user.repository.js';
import { personRepository } from '../src/repositories/person.repository.js';
import { userRoleRepository } from '../src/repositories/user.role.respository.js';
import { hashPassword } from '../src/services/hash.service.js';
import { buildProfile } from './fixtures.js';

vi.mock('../src/config/supabase.js', async () => {
    const m = await import('./supabase.mock.js');
    return { supabase: m.fakeSupabase };
});

const profile = buildProfile();
const safeUser = {
    id_usuario: profile.id_usuario,
    id_persona: profile.id_persona,
    username: 'ana',
    estado: true,
    fecha_creacion: profile.fecha_creacion,
};
const dbError = { code: '23505', message: 'dup' };

beforeEach(() => {
    resetSupabase();
});

describe('userRepository basic queries', () => {
    it('create trims the username', async () => {
        setHandler(() => ({ data: safeUser }));
        expect(await userRepository.create({ id_persona: 'p', username: ' ana ', password_hash: 'h' })).toBe(safeUser);
        expect(opArgs(calls[0], 'insert')?.[0]).toMatchObject({ username: 'ana', password_hash: 'h' });
    });

    it('getById and getByUsername filter correctly', async () => {
        setHandler(() => ({ data: safeUser }));
        await userRepository.getById('u1');
        await userRepository.getByUsername(' ana ');
        expect(opArgs(calls[0], 'eq')).toEqual(['id_usuario', 'u1']);
        expect(opArgs(calls[1], 'eq')).toEqual(['username', 'ana']);
    });

    it('usernameExists is true only when count > 0', async () => {
        setHandler(() => ({ count: 1 }));
        expect(await userRepository.usernameExists(' ana ')).toBe(true);
        expect(opArgs(calls[0], 'eq')).toEqual(['username', 'ana']);
        setHandler(() => ({ count: 0 }));
        expect(await userRepository.usernameExists('ana')).toBe(false);
        setHandler(() => ({ count: null }));
        expect(await userRepository.usernameExists('ana')).toBe(false);
    });

    it('getFull returns the profile', async () => {
        setHandler(() => ({ data: profile }));
        expect(await userRepository.getFull('u1')).toBe(profile);
    });

    it('update trims username only when it is a string', async () => {
        setHandler(() => ({ data: safeUser }));
        await userRepository.update('u1', { username: ' bob ' });
        await userRepository.update('u1', { estado: false });
        expect(opArgs(calls[0], 'update')?.[0]).toEqual({ username: 'bob' });
        expect(opArgs(calls[1], 'update')?.[0]).toEqual({ estado: false });
    });

    it('deactivate / activate / changePasswordHash / remove', async () => {
        setHandler(() => ({ data: safeUser, error: null }));
        await userRepository.deactivate('u1');
        await userRepository.activate('u1');
        await userRepository.changePasswordHash('u1', 'newhash');
        await userRepository.remove('u1');
        expect(opArgs(calls[0], 'update')?.[0]).toEqual({ estado: false });
        expect(opArgs(calls[1], 'update')?.[0]).toEqual({ estado: true });
        expect(opArgs(calls[2], 'update')?.[0]).toEqual({ password_hash: 'newhash' });
        expect(opArgs(calls[3], 'delete')).toEqual([]);
    });

    it.each([
        ['create', () => userRepository.create({ id_persona: 'p', username: 'x', password_hash: 'h' })],
        ['getById', () => userRepository.getById('x')],
        ['getByUsername', () => userRepository.getByUsername('x')],
        ['usernameExists', () => userRepository.usernameExists('x')],
        ['getFull', () => userRepository.getFull('x')],
        ['list', () => userRepository.list()],
        ['update', () => userRepository.update('x', {})],
        ['changePasswordHash', () => userRepository.changePasswordHash('x', 'h')],
        ['remove', () => userRepository.remove('x')],
    ])('%s throws the supabase error', async (_n, run) => {
        setHandler(() => ({ error: dbError }));
        await expect(run()).rejects.toBe(dbError);
    });
});

describe('userRepository.list', () => {
    it('paginates with defaults', async () => {
        setHandler(() => ({ data: [profile], count: 1 }));
        expect(await userRepository.list()).toEqual({ data: [profile], total: 1, page: 1, limit: 20 });
        expect(opArgs(calls[0], 'range')).toEqual([0, 19]);
    });

    it('applies onlyActive, clamps limit and handles null data', async () => {
        setHandler(() => ({ data: null, count: null }));
        const page = await userRepository.list({ page: 2, limit: 1000, onlyActive: true });
        expect(page).toEqual({ data: [], total: 0, page: 2, limit: 100 });
        expect(opArgs(calls[0], 'eq')).toEqual(['estado', true]);
        expect(opArgs(calls[0], 'range')).toEqual([100, 199]);
        const low = await userRepository.list({ page: 0, limit: 0 });
        expect(low).toMatchObject({ page: 1, limit: 1 });
    });
});

describe('userRepository.verifyCredentials', () => {
    it('returns null when the user does not exist', async () => {
        setHandler(() => ({ data: null }));
        expect(await userRepository.verifyCredentials('ghost', 'pw')).toBeNull();
    });

    it('returns null for a wrong password', async () => {
        const hash = await hashPassword('right-password');
        setHandler(() => ({ data: { id_usuario: 'u1', password_hash: hash } }));
        expect(await userRepository.verifyCredentials('ana', 'wrong')).toBeNull();
    });

    it('returns the full profile for the right password', async () => {
        const hash = await hashPassword('right-password');
        const getFull = vi.spyOn(userRepository, 'getFull').mockResolvedValue(profile);
        setHandler(() => ({ data: { id_usuario: 'u1', password_hash: hash } }));
        expect(await userRepository.verifyCredentials(' ana ', 'right-password')).toBe(profile);
        expect(opArgs(calls[0], 'eq')).toEqual(['username', 'ana']);
        expect(getFull).toHaveBeenCalledWith('u1');
    });

    it('throws the supabase error', async () => {
        setHandler(() => ({ error: dbError }));
        await expect(userRepository.verifyCredentials('a', 'b')).rejects.toBe(dbError);
    });
});

describe('userRepository.createFull', () => {
    const input = {
        person: { identificacion: '1234567890', nombres: 'Ana', apellidos: 'Pérez' },
        username: 'ana',
        password_hash: 'h',
        roleIds: ['r1'],
    };
    const person = { id_persona: profile.id_persona };

    it('creates person, user and roles, then returns the full profile', async () => {
        vi.spyOn(personRepository, 'create').mockResolvedValue(person as never);
        vi.spyOn(userRepository, 'create').mockResolvedValue(safeUser);
        const assignMany = vi.spyOn(userRoleRepository, 'assignMany').mockResolvedValue([]);
        vi.spyOn(userRepository, 'getFull').mockResolvedValue(profile);

        expect(await userRepository.createFull(input)).toBe(profile);
        expect(assignMany).toHaveBeenCalledWith(safeUser.id_usuario, ['r1']);
    });

    it('skips role assignment when no roles are given', async () => {
        vi.spyOn(personRepository, 'create').mockResolvedValue(person as never);
        vi.spyOn(userRepository, 'create').mockResolvedValue(safeUser);
        const assignMany = vi.spyOn(userRoleRepository, 'assignMany');
        vi.spyOn(userRepository, 'getFull').mockResolvedValue(profile);

        await userRepository.createFull({ ...input, roleIds: [] });
        expect(assignMany).not.toHaveBeenCalled();
    });

    it('rolls back user and person when a later step fails', async () => {
        vi.spyOn(personRepository, 'create').mockResolvedValue(person as never);
        vi.spyOn(userRepository, 'create').mockResolvedValue(safeUser);
        const boom = new Error('assign failed');
        vi.spyOn(userRoleRepository, 'assignMany').mockRejectedValue(boom);
        const removeRoles = vi.spyOn(userRoleRepository, 'removeAllByUser').mockResolvedValue();
        const removeUser = vi.spyOn(userRepository, 'remove').mockResolvedValue();
        const removePerson = vi.spyOn(personRepository, 'remove').mockResolvedValue();

        await expect(userRepository.createFull(input)).rejects.toBe(boom);
        expect(removeRoles).toHaveBeenCalledWith(safeUser.id_usuario);
        expect(removeUser).toHaveBeenCalledWith(safeUser.id_usuario);
        expect(removePerson).toHaveBeenCalledWith(person.id_persona);
    });

    it('only removes the person when the user was never created', async () => {
        vi.spyOn(personRepository, 'create').mockResolvedValue(person as never);
        const boom = new Error('user failed');
        vi.spyOn(userRepository, 'create').mockRejectedValue(boom);
        const removeUser = vi.spyOn(userRepository, 'remove');
        const removePerson = vi.spyOn(personRepository, 'remove').mockResolvedValue();

        await expect(userRepository.createFull(input)).rejects.toBe(boom);
        expect(removeUser).not.toHaveBeenCalled();
        expect(removePerson).toHaveBeenCalledWith(person.id_persona);
    });

    it('does nothing to roll back when the person insert fails', async () => {
        const boom = new Error('person failed');
        vi.spyOn(personRepository, 'create').mockRejectedValue(boom);
        const removePerson = vi.spyOn(personRepository, 'remove');
        await expect(userRepository.createFull(input)).rejects.toBe(boom);
        expect(removePerson).not.toHaveBeenCalled();
    });

    it('still throws the original error when rollback fails too', async () => {
        vi.spyOn(personRepository, 'create').mockResolvedValue(person as never);
        vi.spyOn(userRepository, 'create').mockResolvedValue(safeUser);
        const boom = new Error('original');
        vi.spyOn(userRoleRepository, 'assignMany').mockRejectedValue(boom);
        vi.spyOn(userRoleRepository, 'removeAllByUser').mockRejectedValue(new Error('rollback'));

        await expect(userRepository.createFull(input)).rejects.toBe(boom);
    });
});
