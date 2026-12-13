import type { SafeFullUser } from '../src/entities/entity.user.js';

type RoleName = string;

/** Usuario completo (sin hash) con roles activos e inactivos para probar el filtrado del JWT */
export const buildProfile = (
    roles: Array<{ estado: boolean; nombre: RoleName; rolEstado: boolean }> = [
        { estado: true, nombre: 'ADMIN', rolEstado: true },
    ]
): SafeFullUser => ({
    id_usuario: '11111111-1111-1111-1111-111111111111',
    id_persona: '22222222-2222-2222-2222-222222222222',
    username: 'ana',
    estado: true,
    fecha_creacion: '2026-01-01T00:00:00.000Z',
    persona: {
        id_persona: '22222222-2222-2222-2222-222222222222',
        identificacion: '1234567890',
        nombres: 'Ana',
        apellidos: 'Pérez',
        correo: 'ana@example.com',
        telefono: null,
        direccion: null,
        estado: true,
    },
    roles: roles.map((r, index) => ({
        estado: r.estado,
        rol: {
            id_rol: `role-${index + 1}`,
            nombre: r.nombre,
            estado: r.rolEstado,
        },
    })),
});
