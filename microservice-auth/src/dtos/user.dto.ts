import { z } from 'zod';
import { passwordSchema, personSchema, usernameSchema } from './auth.dto.js';

export const createUserSchema = z.strictObject({
    username: usernameSchema,
    password: passwordSchema,
    roleId: z.string().uuid(),
    person: personSchema,
});

export const updateUserSchema = z.strictObject({
    username: usernameSchema.optional(),
    password: passwordSchema.optional(),
    estado: z.boolean().optional(),
    person: personSchema.partial().optional(),
    roleIds: z.array(z.string().uuid()).optional(),
});

export const changePasswordSchema = z.strictObject({
    currentPassword: z.string().min(1).max(72),
    newPassword: passwordSchema,
});
