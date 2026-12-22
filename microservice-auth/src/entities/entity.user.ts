import type { Person, NewPerson } from "./entity.person.js";
import type { Role } from "./entity.rol.js";

export interface User {
    id_usuario: string;
    id_persona: string;
    username: string;
    password_hash: string;
    estado: boolean;
    fecha_creacion: string;
}

export type NewUser = {
    id_usuario?: string;
    id_persona: string;
    username: string;
    /** Already-hashed password (bcrypt/argon2). NEVER a plain-text password */
    password_hash: string;
    estado?: boolean;
};

/** User + its person + its roles */
export interface FullUser extends User {
    persona: Person;
    roles: Array<{
        estado: boolean;
        rol: Pick<Role, 'id_rol' | 'nombre' | 'estado'>;
    }>;
}

/** Usuario sin el hash */
export type SafeUser = Omit<User, 'password_hash'>;

/** Usuario + persona + roles, sin el hash */
export type SafeFullUser = Omit<FullUser, 'password_hash'>;

/** Create person + user + roles in a single step */
export type NewFullUser = {
    person: NewPerson;
    username: string;
    password_hash: string;
    /** ids of the roles to assign */
    roleIds?: string[];
};