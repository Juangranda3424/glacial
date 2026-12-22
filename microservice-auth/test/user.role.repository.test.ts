import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calls, opArgs, resetSupabase, setHandler } from './supabase.mock.js';
import { userRoleRepository } from '../src/repositories/user.role.respository.js';

vi.mock('../src/config/supabase.js', async () => {
    const m = await import('./supabase.mock.js');
    return { supabase: m.fakeSupabase };
});

const active = { id_usuario_rol: 'ur1', id_usuario: 'u1', id_rol: 'r1', estado: true };
const inactive = { ...active, estado: false };
const dbError = { code: '23503', message: 'fk' };

beforeEach(() => {
    resetSupabase();
});

describe('userRoleRepository.assign', () => {
    it('returns the assignment untouched when already active', async () => {
        setHandler(() => ({ data: active }));
        expect(await userRoleRepository.assign('u1', 'r1')).toBe(active);
        expect(calls).toHaveLength(1);
    });

    it('reactivates an inactive assignment', async () => {
        setHandler((c) => ({ data: opArgs(c, 'update') ? active : inactive }));
        expect(await userRoleRepository.assign('u1', 'r1')).toBe(active);
        expect(opArgs(calls[1], 'update')?.[0]).toMatchObject({ estado: true });
        expect(opArgs(calls[1], 'eq')).toEqual(['id_usuario_rol', 'ur1']);
    });

    it('throws when reactivation fails', async () => {
        setHandler((c) => (opArgs(c, 'update') ? { error: dbError } : { data: inactive }));
        await expect(userRoleRepository.assign('u1', 'r1')).rejects.toBe(dbError);
    });

    it('inserts a new assignment when none exists', async () => {
        setHandler((c) => ({ data: opArgs(c, 'insert') ? active : null }));
        expect(await userRoleRepository.assign('u1', 'r1')).toBe(active);
        expect(opArgs(calls[1], 'insert')?.[0]).toEqual({ id_usuario: 'u1', id_rol: 'r1' });
    });

    it('throws when the insert fails', async () => {
        setHandler((c) => (opArgs(c, 'insert') ? { error: dbError } : { data: null }));
        await expect(userRoleRepository.assign('u1', 'r1')).rejects.toBe(dbError);
    });
});

describe('userRoleRepository.assignMany', () => {
    it('assigns each unique role once', async () => {
        setHandler(() => ({ data: active }));
        const result = await userRoleRepository.assignMany('u1', ['r1', 'r1', 'r2']);
        expect(result).toHaveLength(2);
        const roleFilters = calls
            .flatMap((c) => c.ops.filter((o) => o.method === 'eq' && o.args[0] === 'id_rol'))
            .map((o) => o.args[1]);
        expect(roleFilters).toEqual(['r1', 'r2']);
    });
});

describe('userRoleRepository queries', () => {
    it('get filters by user and role', async () => {
        setHandler(() => ({ data: active }));
        expect(await userRoleRepository.get('u1', 'r1')).toBe(active);
        expect(calls[0]?.ops.filter((o) => o.method === 'eq').map((o) => o.args)).toEqual([
            ['id_usuario', 'u1'],
            ['id_rol', 'r1'],
        ]);
    });

    it('listByUser filters active by default and all when asked', async () => {
        setHandler(() => ({ data: [active] }));
        expect(await userRoleRepository.listByUser('u1')).toEqual([active]);
        await userRoleRepository.listByUser('u1', false);
        expect(calls[0]?.ops.filter((o) => o.method === 'eq')).toHaveLength(2);
        expect(calls[1]?.ops.filter((o) => o.method === 'eq')).toHaveLength(1);
    });

    it('listByUser returns [] for null data', async () => {
        setHandler(() => ({ data: null }));
        expect(await userRoleRepository.listByUser('u1')).toEqual([]);
    });

    it('getRoleNames keeps only active roles', async () => {
        setHandler(() => ({
            data: [
                { ...active, rol: { nombre: 'ADMIN', estado: true } },
                { ...active, rol: { nombre: 'OLD', estado: false } },
                { ...active, rol: null },
            ],
        }));
        expect(await userRoleRepository.getRoleNames('u1')).toEqual(['ADMIN']);
    });

    it('hasRole compares case-insensitively', async () => {
        setHandler(() => ({ data: [{ ...active, rol: { nombre: 'ADMIN', estado: true } }] }));
        expect(await userRoleRepository.hasRole('u1', ' admin ')).toBe(true);
        expect(await userRoleRepository.hasRole('u1', 'VENDEDOR')).toBe(false);
    });

    it('listUserIdsByRole maps to user ids', async () => {
        setHandler(() => ({ data: [{ id_usuario: 'u1' }, { id_usuario: 'u2' }] }));
        expect(await userRoleRepository.listUserIdsByRole('r1')).toEqual(['u1', 'u2']);
        setHandler(() => ({ data: null }));
        expect(await userRoleRepository.listUserIdsByRole('r1')).toEqual([]);
    });
});

describe('userRoleRepository mutations', () => {
    it('deactivate, unassign and removeAllByUser succeed', async () => {
        setHandler(() => ({ error: null }));
        await userRoleRepository.deactivate('u1', 'r1');
        await userRoleRepository.unassign('u1', 'r1');
        await userRoleRepository.removeAllByUser('u1');
        expect(opArgs(calls[0], 'update')?.[0]).toEqual({ estado: false });
        expect(opArgs(calls[1], 'delete')).toEqual([]);
        expect(opArgs(calls[2], 'delete')).toEqual([]);
    });

    it.each([
        ['get', () => userRoleRepository.get('u', 'r')],
        ['listByUser', () => userRoleRepository.listByUser('u')],
        ['listUserIdsByRole', () => userRoleRepository.listUserIdsByRole('r')],
        ['deactivate', () => userRoleRepository.deactivate('u', 'r')],
        ['unassign', () => userRoleRepository.unassign('u', 'r')],
        ['removeAllByUser', () => userRoleRepository.removeAllByUser('u')],
    ])('%s throws the supabase error', async (_n, run) => {
        setHandler(() => ({ error: dbError }));
        await expect(run()).rejects.toBe(dbError);
    });
});
