import { describe, expect, it, vi } from 'vitest';
import {
    createCategory,
    deactivateCategory,
    getCategory,
    listCategories,
    updateCategory,
} from '../src/services/category.service.js';
import { categoryRepository } from '../src/repositories/category.repository.js';
import { HttpError } from '../src/errors/http.error.js';

const category = {
    id_categoria: '44444444-4444-4444-4444-444444444444',
    nombre: 'Abrigos',
    descripcion: null,
    estado: true,
};

describe('category.service', () => {
    it('getCategory devuelve 404 si no existe', async () => {
        vi.spyOn(categoryRepository, 'getById').mockResolvedValue(null);

        await expect(getCategory('no-existe')).rejects.toMatchObject({
            status: 404,
            message: 'Categoría no encontrada',
        });
    });

    it('lista categorías con el filtro de activas', async () => {
        const list = vi.spyOn(categoryRepository, 'list').mockResolvedValue([category]);

        await expect(listCategories(true)).resolves.toEqual([category]);
        expect(list).toHaveBeenCalledWith(true);
    });

    it('crea una categoría', async () => {
        const create = vi.spyOn(categoryRepository, 'create').mockResolvedValue(category);

        await createCategory({ nombre: 'Abrigos' });

        expect(create).toHaveBeenCalledWith({ nombre: 'Abrigos' });
    });

    it('permite desactivar una categoría sin productos activos', async () => {
        vi.spyOn(categoryRepository, 'getById').mockResolvedValue(category);
        vi.spyOn(categoryRepository, 'countActiveProducts').mockResolvedValue(0);
        const update = vi
            .spyOn(categoryRepository, 'update')
            .mockResolvedValue({ ...category, estado: false });

        const result = await updateCategory(category.id_categoria, { estado: false });

        expect(result.estado).toBe(false);
        expect(update).toHaveBeenCalledWith(category.id_categoria, { estado: false });
    });

    it('no permite desactivar una categoría con productos activos', async () => {
        vi.spyOn(categoryRepository, 'getById').mockResolvedValue(category);
        vi.spyOn(categoryRepository, 'countActiveProducts').mockResolvedValue(3);

        await expect(updateCategory(category.id_categoria, { estado: false })).rejects.toMatchObject({
            status: 409,
            message: 'No se puede desactivar: la categoría tiene productos activos',
        });
    });

    it('no consulta productos cuando no se desactiva', async () => {
        vi.spyOn(categoryRepository, 'getById').mockResolvedValue(category);
        const count = vi.spyOn(categoryRepository, 'countActiveProducts');
        const update = vi.spyOn(categoryRepository, 'update').mockResolvedValue(category);

        await updateCategory(category.id_categoria, { nombre: 'Abrigos largos' });

        expect(count).not.toHaveBeenCalled();
        expect(update).toHaveBeenCalledWith(category.id_categoria, { nombre: 'Abrigos largos' });
    });

    it('deactivateCategory es una baja lógica', async () => {
        vi.spyOn(categoryRepository, 'getById').mockResolvedValue(category);
        vi.spyOn(categoryRepository, 'countActiveProducts').mockResolvedValue(0);
        const update = vi
            .spyOn(categoryRepository, 'update')
            .mockResolvedValue({ ...category, estado: false });

        await deactivateCategory(category.id_categoria);

        expect(update).toHaveBeenCalledWith(category.id_categoria, { estado: false });
    });

    it('propaga el 404 al desactivar una categoría inexistente', async () => {
        vi.spyOn(categoryRepository, 'getById').mockResolvedValue(null);

        await expect(deactivateCategory('no-existe')).rejects.toBeInstanceOf(HttpError);
    });
});
