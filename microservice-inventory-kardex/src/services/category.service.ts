import { categoryRepository } from '../repositories/category.repository.js';
import { HttpError } from '../errors/http.error.js';
import type { CreateCategoryInput, UpdateCategoryInput } from '../dtos/category.dto.js';

export const getCategory = async (id: string) => {
    const category = await categoryRepository.getById(id);
    if (!category) throw new HttpError(404, 'Categoría no encontrada');
    return category;
};

export const listCategories = (onlyActive: boolean) => categoryRepository.list(onlyActive);

export const createCategory = (input: CreateCategoryInput) => categoryRepository.create(input);

export const updateCategory = async (id: string, changes: UpdateCategoryInput) => {
    await getCategory(id);
    if (changes.estado === false && (await categoryRepository.countActiveProducts(id)) > 0) {
        throw new HttpError(409, 'No se puede desactivar: la categoría tiene productos activos');
    }
    return categoryRepository.update(id, changes);
};

/** Baja lógica: las FK son RESTRICT, así que nunca se borra físicamente */
export const deactivateCategory = (id: string) => updateCategory(id, { estado: false });
