import type { Request, Response } from 'express';
import * as authService from '../services/auth.service.js';
import type { TokenPayload } from '../services/jwt.service.js';
import { userRepository } from '../repositories/user.repository.js';
import { HttpError } from '../errors/http.error.js';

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
    const data = req.body as authService.CreateUserByAdminInput;
    const user = await authService.createUserByAdmin(data);
    res.status(201).json(user);
};

export const update = async (req: Request, res: Response) => {
    const id = String(req.params['id']);
    await findUser(id);
    const data = req.body as authService.UpdateProfileInput;
    res.json(await authService.updateProfileService(id, data));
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
    res.status(204).end();
};
