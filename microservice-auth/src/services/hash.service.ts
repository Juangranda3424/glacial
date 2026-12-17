import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 10;

/** Convierte la contraseña en un hash (el salt se genera solo) */
export const hashPassword = (password: string): Promise<string> =>
    bcrypt.hash(password, SALT_ROUNDS);

/** Compara la contraseña escrita con el hash guardado */
export const comparePassword = (password: string, hashedPassword: string): Promise<boolean> =>
    bcrypt.compare(password, hashedPassword);