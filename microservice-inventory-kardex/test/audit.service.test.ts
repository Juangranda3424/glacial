import { describe, expect, it, vi, beforeEach } from 'vitest';
import { logAccessDenied, logCrudOperation } from '../src/services/audit.service.js';

vi.mock('../src/config/supabase.js', () => ({
    supabase: {
        from: vi.fn(),
    },
}));

describe('audit.service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    describe('logAccessDenied', () => {
        it('escribe en consola siempre', async () => {
            const { supabase } = await import('../src/config/supabase.js');
            (supabase.from as any).mockReturnValue({ insert: vi.fn().mockResolvedValue({}) });

            await logAccessDenied({
                status: 401,
                reason: 'Token missing',
                method: 'GET',
                path: '/api/products',
            });

            expect(console.warn).toHaveBeenCalledWith(
                '[glacial][audit]',
                expect.stringContaining('ACCESS_DENIED')
            );
        });

        it('no persiste si userId no es válido UUID', async () => {
            const { supabase } = await import('../src/config/supabase.js');
            (supabase.from as any).mockReturnValue({ insert: vi.fn().mockResolvedValue({}) });

            await logAccessDenied({
                status: 403,
                reason: 'Forbidden',
                method: 'POST',
                path: '/api/products',
                userId: 'not-a-uuid',
            });

            expect(supabase.from).not.toHaveBeenCalled();
        });

        it('no persiste si userId es null/undefined', async () => {
            const { supabase } = await import('../src/config/supabase.js');
            (supabase.from as any).mockReturnValue({ insert: vi.fn().mockResolvedValue({}) });

            await logAccessDenied({
                status: 401,
                reason: 'No token',
                method: 'GET',
                path: '/api/products',
                userId: null,
            });

            expect(supabase.from).not.toHaveBeenCalled();
        });

        it('persiste en AUDITLOG cuando userId es válido UUID (403)', async () => {
            const { supabase } = await import('../src/config/supabase.js');
            const insertMock = vi.fn().mockResolvedValue({});
            (supabase.from as any).mockReturnValue({ insert: insertMock });

            await logAccessDenied({
                status: 403,
                reason: 'Role not allowed',
                method: 'POST',
                path: '/api/products',
                userId: '11111111-1111-1111-1111-111111111111',
                ip: '127.0.0.1',
            });

            expect(supabase.from).toHaveBeenCalledWith('AUDITLOG');
            expect(insertMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    ID_USUARIO: '11111111-1111-1111-1111-111111111111',
                    ENTIDAD_AFECTADA: 'SEGURIDAD',
                    ACCION: 'ACCESO_DENEGADO',
                    IP_ORIGEN: '127.0.0.1',
                })
            );
        });

        it('persiste en AUDITLOG cuando userId es válido UUID (401)', async () => {
            const { supabase } = await import('../src/config/supabase.js');
            const insertMock = vi.fn().mockResolvedValue({});
            (supabase.from as any).mockReturnValue({ insert: insertMock });

            await logAccessDenied({
                status: 401,
                reason: 'Invalid token',
                method: 'GET',
                path: '/api/products',
                userId: '22222222-2222-2222-2222-222222222222',
            });

            expect(supabase.from).toHaveBeenCalledWith('AUDITLOG');
            expect(insertMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    ACCION: 'ACCESO_NO_AUTORIZADO',
                })
            );
        });

        it('maneja errores de persistencia sin lanzar', async () => {
            const { supabase } = await import('../src/config/supabase.js');
            (supabase.from as any).mockReturnValue({
                insert: vi.fn().mockRejectedValue(new Error('DB error')),
            });

            await expect(
                logAccessDenied({
                    status: 403,
                    reason: 'Test',
                    method: 'GET',
                    path: '/test',
                    userId: '11111111-1111-1111-1111-111111111111',
                })
            ).resolves.not.toThrow();

            expect(console.error).toHaveBeenCalledWith(
                '[glacial][audit] No se pudo persistir el evento',
                expect.any(Error)
            );
        });
    });

    describe('logCrudOperation', () => {
        it('no hace nada si userId no es válido UUID', async () => {
            const { supabase } = await import('../src/config/supabase.js');
            (supabase.from as any).mockReturnValue({ insert: vi.fn().mockResolvedValue({}) });

            await logCrudOperation({
                userId: 'invalid',
                entity: 'PRODUCTO',
                action: 'CREATE',
                newValue: { nombre: 'Test' },
            });

            expect(supabase.from).not.toHaveBeenCalled();
        });

        it('no hace nada si userId es null/undefined', async () => {
            const { supabase } = await import('../src/config/supabase.js');
            (supabase.from as any).mockReturnValue({ insert: vi.fn().mockResolvedValue({}) });

            await logCrudOperation({
                userId: null as any,
                entity: 'PRODUCTO',
                action: 'CREATE',
                newValue: { nombre: 'Test' },
            });

            expect(supabase.from).not.toHaveBeenCalled();
        });

        it('persiste la operación CRUD con valores completos', async () => {
            const { supabase } = await import('../src/config/supabase.js');
            const insertMock = vi.fn().mockResolvedValue({});
            (supabase.from as any).mockReturnValue({ insert: insertMock });

            await logCrudOperation({
                userId: '11111111-1111-1111-1111-111111111111',
                entity: 'PRODUCTO',
                action: 'UPDATE',
                oldValue: { nombre: 'Old' },
                newValue: { nombre: 'New' },
                ip: '192.168.1.1',
            });

            expect(supabase.from).toHaveBeenCalledWith('AUDITLOG');
            expect(insertMock).toHaveBeenCalledWith({
                ID_USUARIO: '11111111-1111-1111-1111-111111111111',
                ENTIDAD_AFECTADA: 'PRODUCTO',
                ACCION: 'UPDATE',
                VALOR_ANTERIOR: JSON.stringify({ nombre: 'Old' }),
                VALOR_NUEVO: JSON.stringify({ nombre: 'New' }),
                IP_ORIGEN: '192.168.1.1',
            });
        });

        it('persiste con VALOR_ANTERIOR null cuando no se proporciona', async () => {
            const { supabase } = await import('../src/config/supabase.js');
            const insertMock = vi.fn().mockResolvedValue({});
            (supabase.from as any).mockReturnValue({ insert: insertMock });

            await logCrudOperation({
                userId: '11111111-1111-1111-1111-111111111111',
                entity: 'PRODUCTO',
                action: 'CREATE',
                newValue: { nombre: 'New' },
            });

            expect(insertMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    VALOR_ANTERIOR: null,
                })
            );
        });

        it('persiste con VALOR_NUEVO null cuando no se proporciona', async () => {
            const { supabase } = await import('../src/config/supabase.js');
            const insertMock = vi.fn().mockResolvedValue({});
            (supabase.from as any).mockReturnValue({ insert: insertMock });

            await logCrudOperation({
                userId: '11111111-1111-1111-1111-111111111111',
                entity: 'PRODUCTO',
                action: 'DELETE',
                oldValue: { nombre: 'Deleted' },
            });

            expect(insertMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    VALOR_NUEVO: null,
                })
            );
        });

        it('maneja errores de persistencia sin lanzar', async () => {
            const { supabase } = await import('../src/config/supabase.js');
            (supabase.from as any).mockReturnValue({
                insert: vi.fn().mockRejectedValue(new Error('DB error')),
            });

            await expect(
                logCrudOperation({
                    userId: '11111111-1111-1111-1111-111111111111',
                    entity: 'PRODUCTO',
                    action: 'CREATE',
                    newValue: { nombre: 'Test' },
                })
            ).resolves.not.toThrow();

            expect(console.error).toHaveBeenCalledWith(
                '[glacial][audit] No se pudo persistir la operación CRUD',
                expect.any(Error)
            );
        });
    });
});
