import { z } from 'zod';

export const createCategorySchema = z.strictObject({
    nombre: z.string().trim().min(1).max(100),
    descripcion: z.string().trim().max(200).nullable().optional(),
});

export const updateCategorySchema = z.strictObject({
    nombre: z.string().trim().min(1).max(100).optional(),
    descripcion: z.string().trim().max(200).nullable().optional(),
    estado: z.boolean().optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
