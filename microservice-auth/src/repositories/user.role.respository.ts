import { supabase } from '../config/supabase.js';
import type { Role, UserRole } from '../entities/entity.rol.js';

export const userRoleRepository = {
    /**
        * Asigna un rol a un usuario.
        * - Si el usuario ya lo tiene activo, lo devuelve tal cual.
        * - Si estaba desactivado, lo reactiva (la tabla tiene UNIQUE(id_usuario, id_rol)).
    */
    async assign(userId: string, roleId: string): Promise<UserRole> {
        const existing = await userRoleRepository.get(userId, roleId);

        if (existing) {
            if (existing.estado) return existing;
            const { data, error } = await supabase
                .from('usuariorol')
                .update({ estado: true, fecha_asignacion: new Date().toISOString() })
                .eq('id_usuario_rol', existing.id_usuario_rol)
                .select()
                .single();
            if (error) throw error;
            return data as UserRole;
        }

        const { data, error } = await supabase
            .from('usuariorol')
            .insert({
                id_usuario: userId,
                id_rol: roleId,
            })
            .select()
            .single();
        if (error) throw error;
        return data as UserRole;
    },

    async assignMany(userId: string, roleIds: string[]): Promise<UserRole[]> {
        const unique = [...new Set(roleIds)];
        const result: UserRole[] = [];
        for (const roleId of unique) {
            result.push(await userRoleRepository.assign(userId, roleId));
        }
        return result;
    },

    async get(userId: string, roleId: string): Promise<UserRole | null> {
        const { data, error } = await supabase
            .from('usuariorol')
            .select('*')
            .eq('id_usuario', userId)
            .eq('id_rol', roleId)
            .maybeSingle();
        if (error) throw error;
        return data as UserRole | null;
    },

    /** Assignments of a user together with the role data */
    async listByUser(
        userId: string,
        onlyActive = true
    ): Promise<Array<UserRole & { rol: Role }>> {
        let query = supabase
            .from('usuariorol')
            .select('*, rol:rol(*)')
            .eq('id_usuario', userId);
        if (onlyActive) query = query.eq('estado', true);
        const { data, error } = await query;
        if (error) throw error;
        return (data ?? []) as unknown as Array<UserRole & { rol: Role }>;
    },

    /** Nombres de los roles activos del usuario (asignación activa Y rol activo). Por ejemplo: ['ADMIN','VENDEDOR'] */
    async getRoleNames(userId: string): Promise<string[]> {
        const assignments = await userRoleRepository.listByUser(userId, true);
        return assignments.filter((a) => a.rol?.estado).map((a) => a.rol.nombre);
    },

    /** ids of the users that have an active assignment of the given role */
    async listUserIdsByRole(roleId: string): Promise<string[]> {
        const { data, error } = await supabase
            .from('usuariorol')
            .select('id_usuario')
            .eq('id_rol', roleId)
            .eq('estado', true);
        if (error) throw error;
        return ((data ?? []) as Array<{ id_usuario: string }>).map((row) => row.id_usuario);
    },

    async hasRole(userId: string, roleName: string): Promise<boolean> {
        const names = await userRoleRepository.getRoleNames(userId);
        return names.some((n) => n.toLowerCase() === roleName.trim().toLowerCase());
    },

    /** Removes the role but keeps the history (soft delete) */
    async deactivate(userId: string, roleId: string): Promise<void> {
        const { error } = await supabase
            .from('usuariorol')
            .update({ estado: false })
            .eq('id_usuario', userId)
            .eq('id_rol', roleId);
        if (error) throw error;
    },

    /** Hard delete of one assignment */
    async unassign(userId: string, roleId: string): Promise<void> {
        const { error } = await supabase
            .from('usuariorol')
            .delete()
            .eq('id_usuario', userId)
            .eq('id_rol', roleId);
        if (error) throw error;
    },

    /** Eliminación permanente de todas las asignaciones de un usuario (reversión/limpieza) */
    async removeAllByUser(userId: string): Promise<void> {
        const { error } = await supabase
            .from('usuariorol')
            .delete()
            .eq('id_usuario', userId);
        if (error) throw error;
    },
};