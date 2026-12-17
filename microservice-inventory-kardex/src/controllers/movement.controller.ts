import type { Request, Response } from 'express';
import * as service from '../services/movement.service.js';
import { kardexQuerySchema, listMovementsQuerySchema } from '../dtos/movement.dto.js';
import { idParamSchema } from '../dtos/common.dto.js';
import { currentUser } from '../middlewares/auth.middleware.js';

export const create = async (req: Request, res: Response) => {
    // El bodeguero sale del token, nunca del body
    res.status(201).json(await service.registerMovement(req.body, currentUser(res).sub));
};

export const list = async (req: Request, res: Response) => {
    res.json(await service.listMovements(listMovementsQuerySchema.parse(req.query)));
};

export const getById = async (req: Request, res: Response) => {
    res.json(await service.getMovement(idParamSchema.parse(req.params['id'])));
};

export const kardex = async (req: Request, res: Response) => {
    const productId = idParamSchema.parse(req.params['productId']);
    res.json(await service.getKardex(productId, kardexQuerySchema.parse(req.query)));
};
