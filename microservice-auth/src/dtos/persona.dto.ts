import { personSchema } from './auth.dto.js';

/** Alta de persona (se usa, por ejemplo, al registrar un proveedor) */
export const createPersonSchema = personSchema;

/** Actualización parcial: todos los campos son opcionales */
export const updatePersonSchema = personSchema.partial();
