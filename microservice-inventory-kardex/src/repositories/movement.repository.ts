import { supabase } from '../config/supabase.js';
import type { Movement, MovementDetail, Page } from '../models/inventory.model.js';
import type { CreateMovementInput, ListMovementsQuery } from '../dtos/movement.dto.js';
import { endOfDay, pageRange, startOfDay } from './helpers.js';

const DETAIL_SELECT = '*, producto(codigo_sku, nombre), bodeguero:usuario(username)';

export const movementRepository = {
    /**
     * Registra el movimiento Y actualiza el stock en una sola transacción
     * (fn_registrar_movimiento bloquea la fila del producto, así dos salidas
     * simultáneas no pueden dejar el stock en negativo).
     */
    async register(input: CreateMovementInput, userId: string): Promise<Movement> {
        const { data, error } = await supabase.rpc('fn_registrar_movimiento', {
            p_id_producto: input.id_producto,
            p_id_usuario: userId,
            p_tipo: input.tipo_movimiento,
            p_cantidad: input.cantidad,
            p_observacion: input.observacion ?? null,
        });
        if (error) throw error;
        return data as Movement;
    },

    async getById(id: string): Promise<MovementDetail | null> {
        const { data, error } = await supabase
            .from('movimientoinventario').select(DETAIL_SELECT).eq('id_movimiento', id).maybeSingle();
        if (error) throw error;
        return data as unknown as MovementDetail | null;
    },

    async list(f: ListMovementsQuery): Promise<Page<MovementDetail>> {
        const [from, to] = pageRange(f.page, f.limit);
        let query = supabase
            .from('movimientoinventario')
            .select(DETAIL_SELECT, { count: 'exact' })
            .order('fecha_movimiento', { ascending: false })
            .range(from, to);

        if (f.productId) query = query.eq('id_producto', f.productId);
        if (f.tipo) query = query.eq('tipo_movimiento', f.tipo);
        if (f.desde) query = query.gte('fecha_movimiento', startOfDay(f.desde));
        if (f.hasta) query = query.lte('fecha_movimiento', endOfDay(f.hasta));

        // El texto libre se resuelve primero sobre producto (nombre/SKU) para
        // filtrar movimientos por esos IDs en una sola consulta posterior.
        if (f.q) {
            const safe = f.q.replace(/[,()\\]/g, ' ').trim();
            if (!safe) return { data: [], page: f.page, limit: f.limit, total: 0 };
            const term = `%${safe}%`;
            const { data: productos, error: errorProductos } = await supabase
                .from('producto')
                .select('id_producto')
                .or(`nombre.ilike.${term},codigo_sku.ilike.${term}`)
                .limit(1000);
            if (errorProductos) throw errorProductos;
            const ids = (productos ?? []).map((p) => p.id_producto);
            if (ids.length === 0) return { data: [], page: f.page, limit: f.limit, total: 0 };
            query = query.in('id_producto', ids);
        }

        const { data, error, count } = await query;
        if (error) throw error;
        return {
            data: (data ?? []) as unknown as MovementDetail[],
            page: f.page,
            limit: f.limit,
            total: count ?? 0,
        };
    },

    /** Movimientos de un producto en orden cronológico (base del kardex) */
    async listByProduct(
        productId: string,
        opts: { desde?: string | undefined; hasta?: string | undefined; limit: number }
    ): Promise<MovementDetail[]> {
        let query = supabase
            .from('movimientoinventario')
            .select(DETAIL_SELECT)
            .eq('id_producto', productId)
            .order('fecha_movimiento', { ascending: true })
            .order('id_movimiento', { ascending: true })
            .limit(opts.limit);

        if (opts.desde) query = query.gte('fecha_movimiento', startOfDay(opts.desde));
        if (opts.hasta) query = query.lte('fecha_movimiento', endOfDay(opts.hasta));

        const { data, error } = await query;
        if (error) throw error;
        return (data ?? []) as unknown as MovementDetail[];
    },
};
