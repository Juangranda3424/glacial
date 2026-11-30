import { supabase } from '../config/supabase.js';
import type { Category } from '../models/inventory.model.js';
import type { CreateCategoryInput, UpdateCategoryInput } from '../dtos/category.dto.js';

export const categoryRepository = {
    async create(input: CreateCategoryInput): Promise<Category> {
        const { data, error } = await supabase.from('categoria').insert(input).select().single();
        if (error) throw error;
        return data as Category;
    },

    async list(onlyActive = false): Promise<Category[]> {
        let query = supabase.from('categoria').select('*').order('nombre');
        if (onlyActive) query = query.eq('estado', true);
        const { data, error } = await query;
        if (error) throw error;
        return (data ?? []) as Category[];
    },

    async getById(id: string): Promise<Category | null> {
        const { data, error } = await supabase
            .from('categoria').select('*').eq('id_categoria', id).maybeSingle();
        if (error) throw error;
        return data as Category | null;
    },

    async update(id: string, changes: UpdateCategoryInput): Promise<Category> {
        const { data, error } = await supabase
            .from('categoria').update(changes).eq('id_categoria', id).select().single();
        if (error) throw error;
        return data as Category;
    },

    /** ¿Tiene productos activos? (para no desactivar una categoría en uso) */
    async countActiveProducts(id: string): Promise<number> {
        const { count, error } = await supabase
            .from('producto')
            .select('id_producto', { count: 'exact', head: true })
            .eq('id_categoria', id)
            .eq('estado', true);
        if (error) throw error;
        return count ?? 0;
    },
};
