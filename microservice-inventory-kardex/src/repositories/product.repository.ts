import { supabase } from '../config/supabase.js';
import type { Page, Product } from '../models/inventory.model.js';
import type { CreateProductInput, ListProductsQuery, UpdateProductInput } from '../dtos/product.dto.js';
import { pageRange, sanitizeSearch } from './helpers.js';

type NewProductRow = Omit<CreateProductInput, 'stock_inicial'>;

export const productRepository = {
    /** El stock nace en 0 (default de la BD); el stock inicial entra por movimiento */
    async create(input: NewProductRow): Promise<Product> {
        const { data, error } = await supabase.from('producto').insert(input).select().single();
        if (error) throw error;
        return data as Product;
    },

    async list(f: ListProductsQuery): Promise<Page<Product>> {
        const [from, to] = pageRange(f.page, f.limit);
        let query = supabase
            .from('producto')
            .select('*, categoria(nombre)', { count: 'exact' })
            .order('nombre')
            .range(from, to);

        if (f.onlyActive) query = query.eq('estado', true);
        if (f.categoryId) query = query.eq('id_categoria', f.categoryId);
        if (f.search) {
            const s = sanitizeSearch(f.search);
            query = query.or(`nombre.ilike.%${s}%,codigo_sku.ilike.%${s}%`);
        }

        const { data, error, count } = await query;
        if (error) throw error;
        return { data: (data ?? []) as Product[], page: f.page, limit: f.limit, total: count ?? 0 };
    },

    async getById(id: string): Promise<Product | null> {
        const { data, error } = await supabase
            .from('producto').select('*, categoria(nombre)').eq('id_producto', id).maybeSingle();
        if (error) throw error;
        return data as Product | null;
    },

    async update(id: string, changes: UpdateProductInput): Promise<Product> {
        const { data, error } = await supabase
            .from('producto').update(changes).eq('id_producto', id).select().single();
        if (error) throw error;
        return data as Product;
    },
};
