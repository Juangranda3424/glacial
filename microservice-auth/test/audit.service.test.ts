import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calls, opArgs, resetSupabase, setHandler } from './supabase.mock.js';

vi.mock('../src/config/supabase.js', async () => {
    const m = await import('./supabase.mock.js');
    return { supabase: m.fakeSupabase };
});

import { logAccessDenied, logCrudOperation } from '../src/services/audit.service.js';

const validUserId = '11111111-1111-1111-1111-111111111111';

beforeEach(() => {
    resetSupabase();
    vi.restoreAllMocks();
});

describe('logAccessDenied', () => {
    it('registra en consola y persiste cuando hay usuario válido (403)', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        setHandler(() => ({ data: null, error: null }));

        await logAccessDenied({
            status: 403,
            reason: 'sin permiso',
            method: 'GET',
            path: '/api/users',
            ip: '127.0.0.1',
            userId: validUserId,
        });

        expect(warn).toHaveBeenCalledTimes(1);
        const insertCall = calls.find((c) => c.table === 'AUDITLOG' && opArgs(c, 'insert'));
        expect(insertCall).toBeTruthy();
        expect(opArgs(insertCall, 'insert')?.[0]).toMatchObject({
            ID_USUARIO: validUserId,
            ENTIDAD_AFECTADA: 'SEGURIDAD',
            ACCION: 'ACCESO_DENEGADO',
            IP_ORIGEN: '127.0.0.1',
        });
    });

    it('registra ACCESO_NO_AUTORIZADO para status 401 y sin ip', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        setHandler(() => ({ data: null, error: null }));

        await logAccessDenied({
            status: 401,
            reason: 'token inválido',
            method: 'POST',
            path: '/api/auth/login',
            userId: validUserId,
        });

        expect(warn).toHaveBeenCalledTimes(1);
        const insertCall = calls.find((c) => c.table === 'AUDITLOG' && opArgs(c, 'insert'));
        expect(opArgs(insertCall, 'insert')?.[0]).toMatchObject({
            ACCION: 'ACCESO_NO_AUTORIZADO',
            IP_ORIGEN: null,
        });
    });

    it('no persiste cuando no hay userId válido', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

        await logAccessDenied({
            status: 401,
            reason: 'sin token',
            method: 'GET',
            path: '/api/users/me',
            ip: '127.0.0.1',
            userId: null,
        });

        expect(warn).toHaveBeenCalledTimes(1);
        expect(calls.filter((c) => c.table === 'AUDITLOG')).toHaveLength(0);
    });

    it('captura errores al persistir sin romper el flujo', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        setHandler(() => {
            throw new Error('db down');
        });

        await expect(
            logAccessDenied({
                status: 403,
                reason: 'sin permiso',
                method: 'GET',
                path: '/api/users',
                ip: '127.0.0.1',
                userId: validUserId,
            })
        ).resolves.toBeUndefined();

        expect(warn).toHaveBeenCalledTimes(1);
        expect(errorSpy).toHaveBeenCalledTimes(1);
    });
});

describe('logCrudOperation', () => {
    it('persiste la operación CRUD con valores anterior y nuevo', async () => {
        setHandler(() => ({ data: null, error: null }));

        await logCrudOperation({
            userId: validUserId,
            entity: 'USUARIO',
            action: 'UPDATE',
            oldValue: { nombre: 'Antes' },
            newValue: { nombre: 'Después' },
            ip: '127.0.0.1',
        });

        const insertCall = calls.find((c) => c.table === 'AUDITLOG' && opArgs(c, 'insert'));
        expect(insertCall).toBeTruthy();
        const payload = opArgs(insertCall, 'insert')?.[0] as Record<string, unknown>;
        expect(payload['ID_USUARIO']).toBe(validUserId);
        expect(payload['ENTIDAD_AFECTADA']).toBe('USUARIO');
        expect(payload['ACCION']).toBe('UPDATE');
        expect(payload['VALOR_ANTERIOR']).toBe(JSON.stringify({ nombre: 'Antes' }));
        expect(payload['VALOR_NUEVO']).toBe(JSON.stringify({ nombre: 'Después' }));
        expect(payload['IP_ORIGEN']).toBe('127.0.0.1');
    });

    it('usa null cuando no hay valores anterior/nuevo ni ip', async () => {
        setHandler(() => ({ data: null, error: null }));

        await logCrudOperation({
            userId: validUserId,
            entity: 'USUARIO',
            action: 'DELETE',
        });

        const insertCall = calls.find((c) => c.table === 'AUDITLOG' && opArgs(c, 'insert'));
        const payload = opArgs(insertCall, 'insert')?.[0] as Record<string, unknown>;
        expect(payload['VALOR_ANTERIOR']).toBeNull();
        expect(payload['VALOR_NUEVO']).toBeNull();
        expect(payload['IP_ORIGEN']).toBeNull();
    });

    it('no persiste cuando el userId no es un UUID válido', async () => {
        await logCrudOperation({
            userId: 'not-a-uuid',
            entity: 'USUARIO',
            action: 'CREATE',
            newValue: { id: 'x' },
        });

        expect(calls.filter((c) => c.table === 'AUDITLOG')).toHaveLength(0);
    });

    it('no persiste cuando no hay userId', async () => {
        await logCrudOperation({
            userId: '',
            entity: 'USUARIO',
            action: 'CREATE',
        });

        expect(calls.filter((c) => c.table === 'AUDITLOG')).toHaveLength(0);
    });

    it('captura errores al persistir sin romper el flujo', async () => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        setHandler(() => {
            throw new Error('db down');
        });

        await expect(
            logCrudOperation({
                userId: validUserId,
                entity: 'USUARIO',
                action: 'CREATE',
                newValue: { id: 'x' },
            })
        ).resolves.toBeUndefined();

        expect(errorSpy).toHaveBeenCalledTimes(1);
    });
});
