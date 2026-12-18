import { supabase } from '../config/supabase.js';

export interface AccessAuditInput {
    status: 401 | 403;
    reason: string;
    method: string;
    path: string;
    ip?: string | null;
    userId?: string | null;
}

export interface CrudAuditInput {
    userId: string;
    entity: string;
    action: 'CREATE' | 'UPDATE' | 'DELETE';
    oldValue?: any;
    newValue?: any;
    ip?: string | null;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Registra intentos 401/403. El log estructurado siempre se escribe;
 * la auditoría persistente requiere un usuario identificado (403 con token).
 */
export const logAccessDenied = async (input: AccessAuditInput): Promise<void> => {
    const entry = {
        evento: 'ACCESS_DENIED',
        fecha: new Date().toISOString(),
        status: input.status,
        metodo: input.method,
        ruta: input.path,
        ip: input.ip ?? null,
        usuario: input.userId ?? null,
        motivo: input.reason,
    };

    console.warn('[glacial][audit]', JSON.stringify(entry));

    if (!input.userId || !UUID_PATTERN.test(input.userId)) return;

    try {
        await supabase.from('AUDITLOG').insert({
            ID_USUARIO: input.userId,
            ENTIDAD_AFECTADA: 'SEGURIDAD',
            ACCION: input.status === 401 ? 'ACCESO_NO_AUTORIZADO' : 'ACCESO_DENEGADO',
            VALOR_NUEVO: JSON.stringify(entry),
            IP_ORIGEN: input.ip ?? null,
        });
    } catch (error) {
        console.error('[glacial][audit] No se pudo persistir el evento', error);
    }
};

/**
 * Registra operaciones CRUD en la tabla AUDITLOG.
 */
export const logCrudOperation = async (input: CrudAuditInput): Promise<void> => {
    if (!input.userId || !UUID_PATTERN.test(input.userId)) return;

    try {
        await supabase.from('AUDITLOG').insert({
            ID_USUARIO: input.userId,
            ENTIDAD_AFECTADA: input.entity,
            ACCION: input.action,
            VALOR_ANTERIOR: input.oldValue ? JSON.stringify(input.oldValue) : null,
            VALOR_NUEVO: input.newValue ? JSON.stringify(input.newValue) : null,
            IP_ORIGEN: input.ip ?? null,
        });
    } catch (error) {
        console.error('[glacial][audit] No se pudo persistir la operación CRUD', error);
    }
};
