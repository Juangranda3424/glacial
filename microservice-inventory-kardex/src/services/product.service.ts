import { productRepository } from '../repositories/product.repository.js';
import { movementRepository } from '../repositories/movement.repository.js';
import { categoryRepository } from '../repositories/category.repository.js';
import { HttpError } from '../errors/http.error.js';
import type { CreateProductInput, ListProductsQuery, UpdateProductInput } from '../dtos/product.dto.js';
import type { Express } from 'express';

export const getProduct = async (id: string) => {
    const product = await productRepository.getById(id);
    if (!product) throw new HttpError(404, 'Producto no encontrado');
    return product;
};

export const listProducts = (query: ListProductsQuery) => productRepository.list(query);

const assertActiveCategory = async (id: string) => {
    const category = await categoryRepository.getById(id);
    if (!category) throw new HttpError(400, 'La categoría no existe');
    if (!category.estado) throw new HttpError(400, 'La categoría está inactiva');
};

export const createProduct = async (input: CreateProductInput, userId: string) => {
    await assertActiveCategory(input.id_categoria);
    const { stock_inicial, ...data } = input;
    const product = await productRepository.create(data);

    // El ingreso inicial queda registrado en el kardex como cualquier otra entrada
    if (stock_inicial > 0) {
        await movementRepository.register(
            {
                id_producto: product.id_producto,
                tipo_movimiento: 'ENTRADA',
                cantidad: stock_inicial,
                observacion: 'Stock inicial',
            },
            userId
        );
        return getProduct(product.id_producto);
    }
    return product;
};

export const updateProduct = async (id: string, changes: UpdateProductInput) => {
    await getProduct(id);
    if (changes.id_categoria) await assertActiveCategory(changes.id_categoria);
    return productRepository.update(id, changes);
};

/** Baja lógica: el historial del kardex debe conservarse */
export const deactivateProduct = (id: string) => updateProduct(id, { estado: false });

/**
 * Actualiza el modelo 3D de un producto.
 * Por ahora, convierte el archivo a base64 data URL.
 * En producción, esto debería usar un servicio de almacenamiento (S3, etc.)
 */
export const updateProduct3DModel = async (id: string, file: Express.Multer.File): Promise<string> => {
    await getProduct(id);

    const fileExtension = file.originalname.split('.').pop()?.toLowerCase();
    const mimeType = file.mimetype === 'model/gltf-binary' ? 'model/gltf-binary' : 'model/gltf+json';

    const base64Data = file.buffer.toString('base64');
    const dataUrl = `data:${mimeType};base64,${base64Data}`;

    await productRepository.update(id, { url_modelo_3d: dataUrl });

    return dataUrl;
};
