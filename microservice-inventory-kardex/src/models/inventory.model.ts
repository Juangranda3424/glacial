import type { MovementType } from '../dtos/movement.dto.js';

export interface Category {
    id_categoria: string;
    nombre: string;
    descripcion: string | null;
    estado: boolean;
}

export interface Product {
    id_producto: string;
    id_categoria: string;
    codigo_sku: string;
    nombre: string;
    precio_unitario: number;
    stock_actual: number;
    punto_reorden: number;
    clasificacion_abc: 'A' | 'B' | 'C' | null;
    url_modelo_3d: string | null;
    estado: boolean;
}

export interface Movement {
    id_movimiento: string;
    id_producto: string;
    id_usuario_bodeguero: string;
    tipo_movimiento: MovementType;
    cantidad: number;
    stock_resultante: number;
    observacion: string | null;
    fecha_movimiento: string;
}

export interface MovementDetail extends Movement {
    producto: { codigo_sku: string; nombre: string } | null;
    bodeguero: { username: string } | null;
}

export interface StockAlert {
    id_alerta_stock: string;
    id_producto: string;
    stock_detectado: number;
    estado_alerta: string;
    fecha_generacion: string;
}

export interface Page<T> {
    data: T[];
    page: number;
    limit: number;
    total: number;
}
