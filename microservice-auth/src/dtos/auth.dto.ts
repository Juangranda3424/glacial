import { z } from 'zod';

export const usernameSchema = z.string().trim().min(3).max(50);
export const passwordSchema = z.string().min(8, 'Mínimo 8 caracteres').max(72);

export const personSchema = z.strictObject({
    identificacion: z.string().trim().min(5).max(20),
    nombres: z.string().trim().min(1).max(100),
    apellidos: z.string().trim().min(1).max(100),
    correo: z.string().trim().email().max(100).nullable().optional(),
    telefono: z.string().max(20).nullable().optional(),
    direccion: z.string().max(200).nullable().optional(),
});

export const registerSchema = z.strictObject({
    username: usernameSchema,
    password: passwordSchema,
    person: personSchema,
});

export const loginSchema = z.strictObject({
    username: z.string().trim().min(1).max(50),
    password: z.string().min(1).max(72),
});
