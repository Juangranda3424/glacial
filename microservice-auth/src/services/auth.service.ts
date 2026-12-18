import { userRepository } from '../repositories/user.repository.js';
import { userRoleRepository } from '../repositories/user.role.respository.js';
import { roleRepository } from '../repositories/role.repository.js';
import { personRepository } from '../repositories/person.repository.js';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from './jwt.service.js';
import { hashPassword } from './hash.service.js';
import { HttpError } from '../errors/http.error.js';
import type { NewPerson, Person } from '../entities/entity.person.js';
import type { Pagination } from '../entities/entity.page.js';

export interface RegisterInput {
    person: NewPerson;
    username: string;
    password: string;
}

export interface CreateUserByAdminInput {
    person: NewPerson;
    username: string;
    password: string;
    roleId: string;
}

export interface UpdateProfileInput {
    username?: string;
    password?: string;
    estado?: boolean;
    person?: Partial<Omit<Person, 'id_persona'>>;
    roleIds?: string[];
}

const assertUniquePerson = async (person: NewPerson) => {
    const existingIdentification = await personRepository.getByIdentification(person.identificacion);
    if (existingIdentification) {
        throw new HttpError(409, 'La identificación ingresada ya se encuentra registrada');
    }

    if (person.correo) {
        const existingEmail = await personRepository.getByEmail(person.correo);
        if (existingEmail) {
            throw new HttpError(409, 'El correo ingresado ya se encuentra registrado');
        }
    }
};

/** Registro público: siempre crea un CLIENTE (el rol no se recibe del frontend) */
export const register = async ({ person, username, password }: RegisterInput) => {
    if (await userRepository.usernameExists(username)) {
        throw new HttpError(409, 'El usuario ya está registrado');
    }
    await assertUniquePerson(person);

    const clientRole = await roleRepository.getByName('CLIENTE');
    if (!clientRole) throw new HttpError(500, 'No existe el rol CLIENTE');

    const user = await userRepository.createFull({
        person,
        username,
        password_hash: await hashPassword(password),
        roleIds: [clientRole.id_rol],
    });

    return {
        accessToken: generateAccessToken(user),
        refreshToken: generateRefreshToken(user),
    };
};

/** Registro administrativo: el Gerente crea usuarios con rol definido */
export const createUserByAdmin = async ({ person, username, password, roleId }: CreateUserByAdminInput) => {
    if (await userRepository.usernameExists(username)) {
        throw new HttpError(409, 'El usuario ya está registrado');
    }
    await assertUniquePerson(person);

    const role = await roleRepository.getById(roleId);
    if (!role || !role.estado) {
        throw new HttpError(400, 'El rol seleccionado no es válido');
    }

    return userRepository.createFull({
        person,
        username,
        password_hash: await hashPassword(password),
        roleIds: [role.id_rol],
    });
};

export const login = async (username: string, password: string) => {
    const user = await userRepository.verifyCredentials(username, password);
    if (!user || !user.estado) throw new HttpError(401, 'Credenciales inválidas');

    return {
        accessToken: generateAccessToken(user),
        refreshToken: generateRefreshToken(user),
    };
};

/** Recibe el REFRESH token y entrega un access token nuevo */
export const refreshAccessToken = async (refreshToken: string) => {
    const { sub } = verifyRefreshToken(refreshToken);

    // Se vuelve a leer el usuario: así se aplican bajas y cambios de rol
    const user = await userRepository.getFull(sub);
    if (!user || !user.estado) throw new HttpError(401, 'Usuario no autorizado');

    return { accessToken: generateAccessToken(user) };
};

export const changePassword = async (userId: string, newPassword: string): Promise<void> => {
    await userRepository.changePasswordHash(userId, await hashPassword(newPassword));
};

export const getAllUsersService = (options: Pagination = {}) => userRepository.list(options);

export const getProfileByIdService = (userId: string) => userRepository.getFull(userId);

const isLastActiveAdmin = async (userId: string): Promise<boolean> => {
    const adminRole = await roleRepository.getByName('ADMIN');
    if (!adminRole) return false;

    const assignedUserIds = await userRoleRepository.listUserIdsByRole(adminRole.id_rol);
    if (!assignedUserIds.includes(userId)) return false;

    let activeAdmins = 0;
    for (const id of assignedUserIds) {
        const user = await userRepository.getById(id);
        if (user?.estado) activeAdmins += 1;
    }
    return activeAdmins <= 1;
};

/** Actualiza solo lo que llegue. Los roles deben poder cambiarlos solo los ADMIN */
export const updateProfileService = async (userId: string, data: UpdateProfileInput) => {
    const current = await userRepository.getById(userId);
    if (!current) throw new HttpError(404, 'Usuario no encontrado');

    const { username, password, estado, person, roleIds } = data;

    if (estado === false && current.estado) {
        if (await isLastActiveAdmin(userId)) {
            throw new HttpError(409, 'No se puede desactivar el ?nico administrador activo');
        }
    }

    if (roleIds) {
        const adminRole = await roleRepository.getByName('ADMIN');
        const keepsAdminRole = adminRole ? roleIds.includes(adminRole.id_rol) : true;
        const currentlyAdmin = adminRole ? await userRoleRepository.hasRole(userId, adminRole.nombre) : false;
        if (currentlyAdmin && !keepsAdminRole && current.estado && (await isLastActiveAdmin(userId))) {
            throw new HttpError(409, 'No se puede desactivar el ?nico administrador activo');
        }
    }

    if (person) await personRepository.update(current.id_persona, person);

    if (username !== undefined || estado !== undefined) {
        await userRepository.update(userId, {
            ...(username !== undefined && { username }),
            ...(estado !== undefined && { estado }),
        });
    }

    if (password) await changePassword(userId, password);

    if (roleIds) {
        const assigned = await userRoleRepository.listByUser(userId);
        for (const item of assigned) {
            if (!roleIds.includes(item.id_rol)) {
                await userRoleRepository.deactivate(userId, item.id_rol);
            }
        }
        await userRoleRepository.assignMany(userId, roleIds);
    }

    return userRepository.getFull(userId);
};
