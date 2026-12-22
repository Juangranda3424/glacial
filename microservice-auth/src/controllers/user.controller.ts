import type { Request, Response } from 'express';
import * as authService from '../services/auth.service.js';
import type { TokenPayload } from '../services/jwt.service.js';
import { userRepository } from '../repositories/user.repository.js';
import { HttpError } from '../errors/http.error.js';
import { logCrudOperation } from '../services/audit.service.js';

const findUser = async (id: string) => {
    const user = await authService.getProfileByIdService(id);
    if (!user) throw new HttpError(404, 'Usuario no encontrado');
    return user;
};

const currentUser = (res: Response) => res.locals['auth'] as TokenPayload;

export const list = async (req: Request, res: Response) => {
    res.json(
        await authService.getAllUsersService({
            page: Number(req.query['page']) || 1,
            limit: Number(req.query['limit']) || 20,
            onlyActive: req.query['onlyActive'] === 'true',
        })
    );
};

export const me = async (_req: Request, res: Response) => {
    res.json(await findUser(currentUser(res).sub));
};

export const getById = async (req: Request, res: Response) => {
    res.json(await findUser(String(req.params['id'])));
};

export const create = async (req: Request, res: Response) => {
    const user = currentUser(res);
    const data = req.body as authService.CreateUserByAdminInput;
    const result = await authService.createUserByAdmin(data);
    await logCrudOperation({
        userId: user.sub,
        entity: 'USUARIO',
        action: 'CREATE',
        newValue: result,
        ip: req.ip ?? null,
    });
    res.status(201).json(result);
};

export const update = async (req: Request, res: Response) => {
    const user = currentUser(res);
    const id = String(req.params['id']);
    const oldUser = await findUser(id);
    const data = req.body as authService.UpdateProfileInput;
    const result = await authService.updateProfileService(id, data);
    await logCrudOperation({
        userId: user.sub,
        entity: 'USUARIO',
        action: 'UPDATE',
        oldValue: oldUser,
        newValue: result,
        ip: req.ip ?? null,
    });
    res.json(result);
};

export const changeMyPassword = async (req: Request, res: Response) => {
    const { currentPassword, newPassword } = req.body as {
        currentPassword: string;
        newPassword: string;
    };
    const { sub, user } = currentUser(res);
    const valid = await userRepository.verifyCredentials(user, currentPassword);
    if (!valid || valid.id_usuario !== sub) {
        throw new HttpError(400, 'La contraseña actual no es correcta');
    }
    await authService.changePassword(sub, newPassword);
    await logCrudOperation({
        userId: sub,
        entity: 'USUARIO',
        action: 'UPDATE',
        newValue: { id: sub, action: 'PASSWORD_CHANGE' },
        ip: req.ip ?? null,
    });
    res.status(204).end();
};