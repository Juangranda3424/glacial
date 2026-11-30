import type { Request, Response } from 'express';
import * as service from '../services/product.service.js';
import { listProductsQuerySchema } from '../dtos/product.dto.js';
import { currentUser, isStaff } from '../middlewares/auth.middleware.js';

export const list = async (req: Request, res: Response) => {
    const query = listProductsQuerySchema.parse(req.query);
    // Clientes y vendedores solo ven productos activos
    if (!isStaff(res)) query.onlyActive = true;
    res.json(await service.listProducts(query));
};

export const getById = async (req: Request, res: Response) => {
    const product = await service.getProduct(String(req.params['id']));
    res.json(product);
};

export const create = async (req: Request, res: Response) => {
    res.status(201).json(await service.createProduct(req.body, currentUser(res).sub));
};

export const update = async (req: Request, res: Response) => {
    res.json(await service.updateProduct(String(req.params['id']), req.body));
};

export const remove = async (req: Request, res: Response) => {
    await service.deactivateProduct(String(req.params['id']));
    res.status(204).end();
};
