import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calls, opArgs, resetSupabase, setHandler } from './supabase.mock.js';
import { roleRepository } from '../src/repositories/role.repository.js';

vi.mock('../src/config/supabase.js', async () => {
    const m = await import('./supabase.mock.js');
    return { supabase: m.fakeSupabase };
});

const role = { id_rol: 'r1', nombre: 'ADMIN', descripcion: null, estado: true };
const dbError = { code: '23505', message: 'dup' };

beforeEach(() => {
    resetSupabase();
});

describe('roleRepository', () => {
    it('create trims the name', async () => {
        setHandler(() => ({ data: role }));
        expect(await roleRepository.create({ nombre: ' ADMIN ' })).toBe(role);
        expect(opArgs(calls[0], 'insert')?.[0]).toMatchObject({ nombre: 'ADMIN' });
    });

    it('list returns all roles, or only active ones', async () => {
        setHandler(() => ({ data: [role] }));
        expect(await roleRepository.list()).toEqual([role]);
        expect(opArgs(calls[0], 'eq')).toBeUndefined();

        await roleRepository.list(true);
        expect(opArgs(calls[1], 'eq')).toEqual(['estado', true]);
    });

    it('list returns an empty array when data is null', async () => {
        setHandler(() => ({ data: null }));
        expect(await roleRepository.list()).toEqual([]);
    });

    it('getById filters by id_rol', async () => {
        setHandler(() => ({ data: role }));
        expect(await roleRepository.getById('r1')).toBe(role);
        expect(opArgs(calls[0], 'eq')).toEqual(['id_rol', 'r1']);
    });

    it('getByName escapes wildcards (case-insensitive ilike)', async () => {
        setHandler(() => ({ data: role }));
        await roleRepository.getByName(' ad_min% ');
        expect(opArgs(calls[0], 'ilike')).toEqual(['nombre', 'ad\\_min\\%']);
    });

    it('update trims a string name, and leaves other changes alone', async () => {
        setHandler(() => ({ data: role }));
        await roleRepository.update('r1', { nombre: ' X ' });
        await roleRepository.update('r1', { descripcion: 'd' });
        expect(opArgs(calls[0], 'update')?.[0]).toEqual({ nombre: 'X' });
        expect(opArgs(calls[1], 'update')?.[0]).toEqual({ descripcion: 'd' });
    });

    it('deactivate and activate toggle estado', async () => {
        setHandler(() => ({ data: role }));
        await roleRepository.deactivate('r1');
        await roleRepository.activate('r1');
        expect(opArgs(calls[0], 'update')?.[0]).toEqual({ estado: false });
        expect(opArgs(calls[1], 'update')?.[0]).toEqual({ estado: true });
    });

    it('remove deletes the role', async () => {
        setHandler(() => ({ error: null }));
        await roleRepository.remove('r1');
        expect(opArgs(calls[0], 'delete')).toEqual([]);
        expect(opArgs(calls[0], 'eq')).toEqual(['id_rol', 'r1']);
    });

    it('getOrCreate returns the existing role without inserting', async () => {
        setHandler(() => ({ data: role }));
        expect(await roleRepository.getOrCreate('ADMIN')).toBe(role);
        expect(calls.some((c) => opArgs(c, 'insert'))).toBe(false);
    });

    it('getOrCreate creates the role when missing (with and without description)', async () => {
        setHandler((c) => ({ data: opArgs(c, 'insert') ? role : null }));
        await roleRepository.getOrCreate('NEW', 'desc');
        await roleRepository.getOrCreate('NEW2');
        const inserts = calls.map((c) => opArgs(c, 'insert')?.[0]).filter(Boolean);
        expect(inserts).toEqual([
            { nombre: 'NEW', descripcion: 'desc' },
            { nombre: 'NEW2', descripcion: null },
        ]);
    });

    it.each([
        ['create', () => roleRepository.create({ nombre: 'x' })],
        ['list', () => roleRepository.list()],
        ['getById', () => roleRepository.getById('x')],
        ['getByName', () => roleRepository.getByName('x')],
        ['update', () => roleRepository.update('x', {})],
        ['remove', () => roleRepository.remove('x')],
    ])('%s throws the supabase error', async (_n, run) => {
        setHandler(() => ({ error: dbError }));
        await expect(run()).rejects.toBe(dbError);
    });
});
