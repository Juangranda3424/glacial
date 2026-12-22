import { describe, expect, it, vi } from 'vitest';
import {
    createProduct,
    deactivateProduct,
    getProduct,
    listProducts,
    updateProduct,
} from '../src/services/product.service.js';
import { productRepository } from '../src/repositories/product.repository.js';
import { categoryRepository } from '../src/repositories/category.repository.js';
import { movementRepository } from '../src/repositories/movement.repository.js';
import { HttpError } from '../src/errors/http.error.js';
import { buildProduct } from './fixtures.js';
import type { CreateProductInput } from '../src/dtos/product.dto.js';

const input: CreateProductInput = {
    id_categoria: '44444444-4444-4444-4444-444444444444',
    codigo_sku: 'SKU-001',
    nombre: 'Guante térmico',
    precio_unitario: 12.5,
    punto_reorden: 0,
    stock_inicial: 0,
};

describe('getProduct', () => {
    it('devuelve 404 si el producto no existe', async () => {
        vi.spyOn(productRepository, 'getById').mockResolvedValue(null);

        await expect(getProduct('no-existe')).rejects.toMatchObject({
            status: 404,
            message: 'Producto no encontrado',
        });
    });

    it('devuelve el producto encontrado', async () => {
        const product = buildProduct();
        vi.spyOn(productRepository, 'getById').mockResolvedValue(product);

        await expect(getProduct(product.id_producto)).resolves.toBe(product);
    });
});

describe('listProducts', () => {
    it('delega los filtros al repositorio', async () => {
        const query = { page: 1, limit: 20, onlyActive: true };
        const list = vi
            .spyOn(productRepository, 'list')
            .mockResolvedValue({ data: [], page: 1, limit: 20, total: 0 });

        await listProducts(query);

        expect(list).toHaveBeenCalledWith(query);
    });
});

describe('createProduct', () => {
    it('falla si la categoría no existe', async () => {
        vi.spyOn(categoryRepository, 'getById').mockResolvedValue(null);

        await expect(createProduct(input, 'user-1')).rejects.toMatchObject({
            status: 400,
            message: 'La categoría no existe',
        });
    });

    it('falla si la categoría está inactiva', async () => {
        vi.spyOn(categoryRepository, 'getById').mockResolvedValue({
            id_categoria: input.id_categoria,
            nombre: 'Abrigos',
            descripcion: null,
            estado: false,
        });

        await expect(createProduct(input, 'user-1')).rejects.toMatchObject({
            status: 400,
            message: 'La categoría está inactiva',
        });
    });

    it('crea el producto sin movimiento cuando el stock inicial es 0', async () => {
        vi.spyOn(categoryRepository, 'getById').mockResolvedValue({
            id_categoria: input.id_categoria,
            nombre: 'Abrigos',
            descripcion: null,
            estado: true,
        });
        const created = buildProduct({ stock_actual: 0 });
        const create = vi.spyOn(productRepository, 'create').mockResolvedValue(created);
        const register = vi.spyOn(movementRepository, 'register');

        const result = await createProduct(input, 'user-1');

        expect(result).toBe(created);
        expect(create).toHaveBeenCalledWith(expect.not.objectContaining({ stock_inicial: expect.anything() }));
        expect(register).not.toHaveBeenCalled();
    });

    it('registra la entrada "Stock inicial" y devuelve el producto actualizado', async () => {
        vi.spyOn(categoryRepository, 'getById').mockResolvedValue({
            id_categoria: input.id_categoria,
            nombre: 'Abrigos',
            descripcion: null,
            estado: true,
        });
        const created = buildProduct({ stock_actual: 0 });
        vi.spyOn(productRepository, 'create').mockResolvedValue(created);
        const register = vi.spyOn(movementRepository, 'register').mockResolvedValue({
            id_movimiento: 'm1',
            id_producto: created.id_producto,
            id_usuario_bodeguero: 'user-1',
            tipo_movimiento: 'ENTRADA',
            cantidad: 5,
            stock_resultante: 5,
            observacion: 'Stock inicial',
            fecha_movimiento: '2026-01-01T10:00:00',
        });
        const updated = buildProduct({ stock_actual: 5 });
        vi.spyOn(productRepository, 'getById').mockResolvedValue(updated);

        const result = await createProduct({ ...input, stock_inicial: 5 }, 'user-1');

        expect(register).toHaveBeenCalledWith(
            {
                id_producto: created.id_producto,
                tipo_movimiento: 'ENTRADA',
                cantidad: 5,
                observacion: 'Stock inicial',
            },
            'user-1'
        );
        expect(result).toBe(updated);
    });
});

describe('updateProduct', () => {
    it('falla si el producto no existe', async () => {
        vi.spyOn(productRepository, 'getById').mockResolvedValue(null);

        await expect(updateProduct('no-existe', { nombre: 'Otro' })).rejects.toBeInstanceOf(HttpError);
    });

    it('valida la nueva categoría cuando cambia', async () => {
        vi.spyOn(productRepository, 'getById').mockResolvedValue(buildProduct());
        vi.spyOn(categoryRepository, 'getById').mockResolvedValue(null);

        await expect(
            updateProduct('33333333-3333-3333-3333-333333333333', {
                id_categoria: '99999999-9999-9999-9999-999999999999',
            })
        ).rejects.toMatchObject({ message: 'La categoría no existe' });
    });

    it('actualiza los cambios permitidos', async () => {
        vi.spyOn(productRepository, 'getById').mockResolvedValue(buildProduct());
        const updated = buildProduct({ nombre: 'Guante pro' });
        const update = vi.spyOn(productRepository, 'update').mockResolvedValue(updated);

        const result = await updateProduct('33333333-3333-3333-3333-333333333333', {
            nombre: 'Guante pro',
        });

        expect(update).toHaveBeenCalledWith('33333333-3333-3333-3333-333333333333', {
            nombre: 'Guante pro',
        });
        expect(result).toBe(updated);
    });

    it('deactivateProduct hace baja lógica con el mismo flujo de update', async () => {
        vi.spyOn(productRepository, 'getById').mockResolvedValue(buildProduct());
        const update = vi.spyOn(productRepository, 'update').mockResolvedValue(
            buildProduct({ estado: false })
        );

        await deactivateProduct('33333333-3333-3333-3333-333333333333');

        expect(update).toHaveBeenCalledWith('33333333-3333-3333-3333-333333333333', {
            estado: false,
        });
    });
});
