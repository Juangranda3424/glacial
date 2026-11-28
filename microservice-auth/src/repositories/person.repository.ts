import { supabase } from '../config/supabase.js';
import type { NewPerson, Person } from '../entities/entity.person.js';
import type { Pagination, Page } from '../entities/entity.page.js';


export const personRepository = {
    async create(input: NewPerson): Promise<Person> {
        const { data, error } = await supabase
            .from('persona')
            .insert({
                ...input,
                identificacion: input.identificacion.trim(),
                nombres: input.nombres.trim(),
                apellidos: input.apellidos.trim(),
                correo: input.correo?.trim().toLowerCase() ?? null,
            })
            .select()
            .single();
        if (error) throw error;
        return data as Person;
    },

    async getById(id: string): Promise<Person | null> {
        const { data, error } = await supabase
            .from('persona')
            .select('*')
            .eq('id_persona', id)
            .maybeSingle();
        if (error) throw error;
        return data as Person | null;
    },

    async getByIdentification(identification: string): Promise<Person | null> {
        const { data, error } = await supabase
            .from('persona')
            .select('*')
            .eq('identificacion', identification.trim())
            .maybeSingle();
        if (error) throw error;
        return data as Person | null;
    },

    async getByEmail(email: string): Promise<Person | null> {
        // Escape % _ \ so the email is matched literally by ilike
        const literal = email.trim().replace(/[\\%_]/g, '\\$&');
        const { data, error } = await supabase
            .from('persona')
            .select('*')
            .ilike('correo', literal)
            .limit(1)
            .maybeSingle();
        if (error) throw error;
        return data as Person | null;
    },

    async list(options: Pagination = {}): Promise<Page<Person>> {
        const page = Math.max(1, options.page ?? 1);
        const limit = Math.min(100, Math.max(1, options.limit ?? 20));
        const from = (page - 1) * limit;

        let query = supabase
            .from('persona')
            .select('*', { count: 'exact' })
            .order('apellidos')
            .order('nombres')
            .range(from, from + limit - 1);
        if (options.onlyActive) query = query.eq('estado', true);

        const { data, count, error } = await query;
        if (error) throw error;
        return { data: (data ?? []) as Person[], total: count ?? 0, page, limit };
    },

    async update(id: string, changes: Partial<Omit<Person, 'id_persona'>>): Promise<Person> {
        const clean = { ...changes };
        if (typeof clean.correo === 'string') clean.correo = clean.correo.trim().toLowerCase();
        const { data, error } = await supabase
            .from('persona')
            .update(clean)
            .eq('id_persona', id)
            .select()
            .single();
        if (error) throw error;
        return data as Person;
    },

    /** Soft delete (recommended) */
    async deactivate(id: string): Promise<Person> {
        return personRepository.update(id, { estado: false });
    },

    async activate(id: string): Promise<Person> {
        return personRepository.update(id, { estado: true });
    },

    /* Remueve a una persona de la base de datos (hard delete). Falla si algún usuario tiene esta persona asignada (código 23503) */
    async remove(id: string): Promise<void> {
        const { error } = await supabase.from('persona').delete().eq('id_persona', id);
        if (error) throw error;
    },
};