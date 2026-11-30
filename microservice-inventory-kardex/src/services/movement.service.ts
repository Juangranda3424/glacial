import { movementRepository } from '../repositories/movement.repository.js';
import { productRepository } from '../repositories/product.repository.js';
import { HttpError } from '../errors/http.error.js';
import type { CreateMovementInput, KardexQuery, ListMovementsQuery, MovementType } from '../dtos/movement.dto.js';

const INCREASES: MovementType[] = ['ENTRADA', 'AJUSTE_POSITIVO'];

export const registerMovement = (input: CreateMovementInput, userId: string) =>
    movementRepository.register(input, userId);

export const listMovements = (query: ListMovementsQuery) => movementRepository.list(query);

export const getMovement = async (id: string) => {
    const movement = await movementRepository.getById(id);
    if (!movement) throw new HttpError(404, 'Movimiento no encontrado');
    return movement;
};

/**
 * Kardex de un producto: cada fila con su entrada, salida y saldo.
 * El saldo sale de stock_resultante, que la BD guarda en cada movimiento.
 */
export const getKardex = async (productId: string, query: KardexQuery) => {
    const product = await productRepository.getById(productId);
    if (!product) throw new HttpError(404, 'Producto no encontrado');

    const movements = await movementRepository.listByProduct(productId, query);

    let totalEntradas = 0;
    let totalSalidas = 0;
    const rows = movements.map((m) => {
        const isEntry = INCREASES.includes(m.tipo_movimiento);
        if (isEntry) totalEntradas += m.cantidad;
        else totalSalidas += m.cantidad;
        return {
            id_movimiento: m.id_movimiento,
            fecha: m.fecha_movimiento,
            tipo_movimiento: m.tipo_movimiento,
            entrada: isEntry ? m.cantidad : 0,
            salida: isEntry ? 0 : m.cantidad,
            saldo: m.stock_resultante,
            observacion: m.observacion,
            usuario: m.bodeguero?.username ?? null,
        };
    });

    const first = rows[0];
    const saldoInicial = first ? first.saldo - first.entrada + first.salida : product.stock_actual;
    const last = rows[rows.length - 1];

    return {
        producto: {
            id_producto: product.id_producto,
            codigo_sku: product.codigo_sku,
            nombre: product.nombre,
            stock_actual: product.stock_actual,
        },
        periodo: { desde: query.desde ?? null, hasta: query.hasta ?? null },
        saldo_inicial: saldoInicial,
        movimientos: rows,
        total_entradas: totalEntradas,
        total_salidas: totalSalidas,
        saldo_final: last ? last.saldo : saldoInicial,
        /** true si hubo más movimientos que `limit` y se cortó la lista */
        truncado: rows.length === query.limit,
    };
};
