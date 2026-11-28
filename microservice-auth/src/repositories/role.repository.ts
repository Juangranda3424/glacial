import { supabase } from '../config/supabase.js';
import type { NewRole, Role } from '../entities/entity.rol.js'

export const roleRepository = {

    async create(input: NewRole): Promise<Role> {
        const { data, error } = await supabase
            .from('rol')
            .insert({
                ...input,
                nombre: input.nombre.trim(),
            })
            .select()
            .single();
        if (error) throw error;
        return data as Role;
    },

    async list(onlyActive = false): Promise<Role[]> {
        let query = supabase.from('rol').select('*').order('nombre');
        if (onlyActive) query = query.eq('estado', true);
        const { data, error } = await query;
        if (error) throw error;
        return (data ?? []) as Role[];
    },

    async getById(id: string): Promise<Role | null> {
        const { data, error } = await supabase
            .from('rol')
            .select('*')
            .eq('id_rol', id)
            .maybeSingle();
        if (error) throw error;
        return data as Role | null;
    },

    /** 
     * Obtiene un rol por su nombre (case-insensitive) por ejemplo: 'admin' encuentra 'ADMIN'
     */
    async getByName(name: string): Promise<Role | null> {
        const literal = name.trim().replace(/[\\%_]/g, '\\$&');
        const { data, error } = await supabase
            .from('rol')
            .select('*')
            .ilike('nombre', literal)
            .limit(1)
            .maybeSingle();
        if (error) throw error;
        return data as Role | null;
    },


    async update(id: string, changes: Partial<Omit<Role, 'id_rol'>>): Promise<Role> {
        const clean = { ...changes };
        if (typeof clean.nombre === 'string') clean.nombre = clean.nombre.trim();
        const { data, error } = await supabase
            .from('rol')
            .update(clean)
            .eq('id_rol', id)
            .select()
            .single();
        if (error) throw error;
        return data as Role;
    },

    /** 
     * Elimina un rol por su ID (soft delete recommended)
     */
    async deactivate(id: string): Promise<Role> {
        return roleRepository.update(id, { estado: false });
    },

    /** 
     * Reactiva un rol por su ID
     */
    async activate(id: string): Promise<Role> {
        return roleRepository.update(id, { estado: true });
    },

    /** 
     * Elimina un rol por su ID (hard delete). Falla si algún usuario tiene este rol asignado (código 23503)
     */
    async remove(id: string): Promise<void> {
        const { error } = await supabase.from('rol').delete().eq('id_rol', id);
        if (error) throw error;
    },

    /** 
     * Obtiene el rol; lo crea si no existe
     */
    async getOrCreate(name: string, description?: string): Promise<Role> {
        const existing = await roleRepository.getByName(name);
        if (existing) return existing;
        return roleRepository.create({ nombre: name, descripcion: description ?? null });
    },
};