import { supabase } from '../config/supabase.js';
import { personRepository } from './person.repository.js';
import { userRoleRepository } from './user.role.respository.js';
import { comparePassword } from '../services/hash.service.js';
import type { NewFullUser, NewUser, SafeFullUser, SafeUser, User } from '../entities/entity.user.js';
import type { Pagination, Page } from '../entities/entity.page.js';
import type { Person } from '../entities/entity.person.js';

/** Columnas de `usuario` que se pueden devolver (sin password_hash) */
const USER_COLUMNS = 'id_usuario, id_persona, username, estado, fecha_creacion';

const FULL_SELECT = `${USER_COLUMNS}, persona:persona(*), roles:usuariorol(estado, rol:rol(id_rol, nombre, estado))`;

export const userRepository = {
    /** Crea SOLO el usuario (la persona ya debe existir) */
    async create(input: NewUser): Promise<SafeUser> {
        const { data, error } = await supabase
            .from('usuario')
            .insert({ ...input, username: input.username.trim() })
            .select(USER_COLUMNS)
            .single();
        if (error) throw error;
        return data as unknown as SafeUser;
    },

    /** Crea persona + usuario + roles en un solo paso */
    async createFull(input: NewFullUser): Promise<SafeFullUser> {
        let person: Person | null = null;
        let user: SafeUser | null = null;

        try {
            person = await personRepository.create(input.person);
            user = await userRepository.create({
                id_persona: person.id_persona,
                username: input.username,
                password_hash: input.password_hash,
            });
            if (input.roleIds?.length) {
                await userRoleRepository.assignMany(user.id_usuario, input.roleIds);
            }
            const full = await userRepository.getFull(user.id_usuario);
            return full as SafeFullUser;
        } catch (err) {
            // Rollback manual (en orden inverso)
            try {
                if (user) {
                    await userRoleRepository.removeAllByUser(user.id_usuario);
                    await userRepository.remove(user.id_usuario);
                }
                if (person) await personRepository.remove(person.id_persona);
            } catch {
                /* si el rollback también falla, igual se lanza el error original */
            }
            throw err;
        }
    },

    /** Busca un usuario por su id. Devuelve null si no existe */
    async getById(id: string): Promise<SafeUser | null> {
        const { data, error } = await supabase
            .from('usuario')
            .select(USER_COLUMNS)
            .eq('id_usuario', id)
            .maybeSingle();
        if (error) throw error;
        return data as unknown as SafeUser | null;
    },

    /** Busca un usuario por su username. Devuelve null si no existe */
    async getByUsername(username: string): Promise<SafeUser | null> {
        const { data, error } = await supabase
            .from('usuario')
            .select(USER_COLUMNS)
            .eq('username', username.trim())
            .maybeSingle();
        if (error) throw error;
        return data as unknown as SafeUser | null;
    },

    /** Indica si ya existe un usuario con ese username */
    async usernameExists(username: string): Promise<boolean> {
        const { count, error } = await supabase
            .from('usuario')
            .select('id_usuario', { count: 'exact', head: true })
            .eq('username', username.trim());
        if (error) throw error;
        return (count ?? 0) > 0;
    },

    /** Usuario + persona + roles */
    async getFull(id: string): Promise<SafeFullUser | null> {
        const { data, error } = await supabase
            .from('usuario')
            .select(FULL_SELECT)
            .eq('id_usuario', id)
            .maybeSingle();
        if (error) throw error;
        return data as unknown as SafeFullUser | null;
    },

    /**
     * Para el LOGIN: el hash se lee y se compara aquí, nunca sale.
     * Devuelve el usuario si la contraseña es correcta, o null.
     */
    async verifyCredentials(username: string, password: string): Promise<SafeFullUser | null> {
        const { data, error } = await supabase
            .from('usuario')
            .select('id_usuario, password_hash')
            .eq('username', username.trim())
            .maybeSingle();
        if (error) throw error;
        if (!data) return null;

        const valid = await comparePassword(password, data.password_hash);
        if (!valid) return null;

        return userRepository.getFull(data.id_usuario);
    },

    /** Lista usuarios con paginación. Máximo 100 por página */
    async list(options: Pagination = {}): Promise<Page<SafeFullUser>> {
        const page = Math.max(1, options.page ?? 1);
        const limit = Math.min(100, Math.max(1, options.limit ?? 20));
        const from = (page - 1) * limit;

        let query = supabase
            .from('usuario')
            .select(FULL_SELECT, { count: 'exact' })
            .order('fecha_creacion', { ascending: false })
            .range(from, from + limit - 1);
        if (options.onlyActive) query = query.eq('estado', true);

        const { data, count, error } = await query;
        if (error) throw error;
        const rows = (data ?? []) as unknown as SafeFullUser[];
        return { data: rows, total: count ?? 0, page, limit };
    },

    /** Actualiza username, persona asociada o estado. Para la contraseña usa changePasswordHash() */
    async update(
        id: string,
        changes: Partial<Pick<User, 'username' | 'id_persona' | 'estado'>>
    ): Promise<SafeUser> {
        const clean = { ...changes };
        if (typeof clean.username === 'string') clean.username = clean.username.trim();
        const { data, error } = await supabase
            .from('usuario')
            .update(clean)
            .eq('id_usuario', id)
            .select(USER_COLUMNS)
            .single();
        if (error) throw error;
        return data as unknown as SafeUser;
    },

    /** Recibe el hash nuevo ya calculado */
    async changePasswordHash(id: string, newHash: string): Promise<void> {
        const { error } = await supabase
            .from('usuario')
            .update({ password_hash: newHash })
            .eq('id_usuario', id);
        if (error) throw error;
    },

    /** Borrado lógico */
    async deactivate(id: string): Promise<SafeUser> {
        return userRepository.update(id, { estado: false });
    },

    async activate(id: string): Promise<SafeUser> {
        return userRepository.update(id, { estado: true });
    },

    /** Borrado físico. Falla (code 23503) si tiene registros asociados */
    async remove(id: string): Promise<void> {
        const { error } = await supabase.from('usuario').delete().eq('id_usuario', id);
        if (error) throw error;
    },
};