import { supabase } from '../config/supabase.js';
import type { Page, StockAlert } from '../models/inventory.model.js';
import { pageRange } from './helpers.js';

export const alertRepository = {
    async list(page: number, limit: number, estado?: string): Promise<Page<StockAlert>> {
        const [from, to] = pageRange(page, limit);
        let query = supabase
            .from('alertastockcritico')
            .select('*, producto(codigo_sku, nombre, stock_actual, punto_reorden)', { count: 'exact' })
            .order('fecha_generacion', { ascending: false })
            .range(from, to);
        if (estado) query = query.eq('estado_alerta', estado);

        const { data, error, count } = await query;
        if (error) throw error;
        return { data: (data ?? []) as StockAlert[], page, limit, total: count ?? 0 };
    },
};
