import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calls, opArgs, resetSupabase, setHandler } from './supabase.mock.js';
import { personRepository } from '../src/repositories/person.repository.js';

vi.mock('../src/config/supabase.js', async () => {
    const m = await import('./supabase.mock.js');
    return { supabase: m.fakeSupabase };
});

const row = { id_persona: 'p1', nombres: 'Ana' };
const dbError = { code: '23503', message: 'fk' };

beforeEach(() => {
    resetSupabase();
});

describe('personRepository.create', () => {
    it('trims fields, lowercases the email and returns the row', async () => {
        setHandler(() => ({ data: row }));
        const result = await personRepository.create({
            identificacion: ' 123456 ',
            nombres: ' Ana ',
            apellidos: ' Pérez ',
            correo: ' ANA@Example.COM ',
        });

        expect(result).toBe(row);
        expect(calls[0]?.table).toBe('persona');
        expect(opArgs(calls[0], 'insert')?.[0]).toMatchObject({
            identificacion: '123456',
            nombres: 'Ana',
            apellidos: 'Pérez',
            correo: 'ana@example.com',
        });
    });

    it('stores a null email when none is given', async () => {
        setHandler(() => ({ data: row }));
        await personRepository.create({ identificacion: '123456', nombres: 'A', apellidos: 'B' });
        expect(opArgs(calls[0], 'insert')?.[0]).toMatchObject({ correo: null });
    });

    it('throws the supabase error', async () => {
        setHandler(() => ({ error: dbError }));
        await expect(
            personRepository.create({ identificacion: '123456', nombres: 'A', apellidos: 'B' })
        ).rejects.toBe(dbError);
    });
});

describe('personRepository lookups', () => {
    it('getById filters by id_persona', async () => {
        setHandler(() => ({ data: row }));
        expect(await personRepository.getById('p1')).toBe(row);
        expect(opArgs(calls[0], 'eq')).toEqual(['id_persona', 'p1']);
    });

    it('getByIdentification trims the identification', async () => {
        setHandler(() => ({ data: null }));
        expect(await personRepository.getByIdentification(' 999 ')).toBeNull();
        expect(opArgs(calls[0], 'eq')).toEqual(['identificacion', '999']);
    });

    it('getByEmail escapes LIKE wildcards', async () => {
        setHandler(() => ({ data: row }));
        await personRepository.getByEmail(' a_b%c\\d@x.com ');
        expect(opArgs(calls[0], 'ilike')).toEqual(['correo', 'a\\_b\\%c\\\\d@x.com']);
    });

    it.each([
        ['getById', () => personRepository.getById('x')],
        ['getByIdentification', () => personRepository.getByIdentification('x')],
        ['getByEmail', () => personRepository.getByEmail('x')],
    ])('%s throws the supabase error', async (_name, run) => {
        setHandler(() => ({ error: dbError }));
        await expect(run()).rejects.toBe(dbError);
    });
});

describe('personRepository.list', () => {
    it('uses defaults and returns the page', async () => {
        setHandler(() => ({ data: [row], count: 1 }));
        const page = await personRepository.list();
        expect(page).toEqual({ data: [row], total: 1, page: 1, limit: 20 });
        expect(opArgs(calls[0], 'range')).toEqual([0, 19]);
        expect(opArgs(calls[0], 'eq')).toBeUndefined();
    });

    it('filters active, clamps limit and computes the offset', async () => {
        setHandler(() => ({ data: [], count: 0 }));
        const page = await personRepository.list({ page: 3, limit: 500, onlyActive: true });
        expect(page.limit).toBe(100);
        expect(opArgs(calls[0], 'range')).toEqual([200, 299]);
        expect(opArgs(calls[0], 'eq')).toEqual(['estado', true]);
    });

    it('clamps page and limit to at least 1 and tolerates null data/count', async () => {
        setHandler(() => ({ data: null, count: null }));
        const page = await personRepository.list({ page: -4, limit: 0 });
        expect(page).toEqual({ data: [], total: 0, page: 1, limit: 1 });
    });

    it('throws the supabase error', async () => {
        setHandler(() => ({ error: dbError }));
        await expect(personRepository.list()).rejects.toBe(dbError);
    });
});

describe('personRepository.update / activate / deactivate / remove', () => {
    it('lowercases and trims a string email', async () => {
        setHandler(() => ({ data: row }));
        await personRepository.update('p1', { correo: ' X@Y.com ' });
        expect(opArgs(calls[0], 'update')?.[0]).toEqual({ correo: 'x@y.com' });
        expect(opArgs(calls[0], 'eq')).toEqual(['id_persona', 'p1']);
    });

    it('keeps a null email untouched', async () => {
        setHandler(() => ({ data: row }));
        await personRepository.update('p1', { correo: null });
        expect(opArgs(calls[0], 'update')?.[0]).toEqual({ correo: null });
    });

    it('update throws the supabase error', async () => {
        setHandler(() => ({ error: dbError }));
        await expect(personRepository.update('p1', {})).rejects.toBe(dbError);
    });

    it('deactivate and activate set estado', async () => {
        setHandler(() => ({ data: row }));
        await personRepository.deactivate('p1');
        await personRepository.activate('p1');
        expect(opArgs(calls[0], 'update')?.[0]).toEqual({ estado: false });
        expect(opArgs(calls[1], 'update')?.[0]).toEqual({ estado: true });
    });

    it('remove deletes by id and throws on error', async () => {
        setHandler(() => ({ error: null }));
        await personRepository.remove('p1');
        expect(opArgs(calls[0], 'delete')).toEqual([]);
        expect(opArgs(calls[0], 'eq')).toEqual(['id_persona', 'p1']);

        setHandler(() => ({ error: dbError }));
        await expect(personRepository.remove('p1')).rejects.toBe(dbError);
    });
});
