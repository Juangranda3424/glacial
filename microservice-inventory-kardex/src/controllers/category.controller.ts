import type { Request, Response } from 'express';
import * as service from '../services/category.service.js';
import { booleanQuery } from '../dtos/common.dto.js';

export const list = async (req: Request, res: Response) => {
    const onlyActive = booleanQuery.optional().parse(req.query['onlyActive']) ?? false;
    res.json(await service.listCategories(onlyActive));
};

export const getById = async (req: Request, res: Response) => {
    res.json(await service.getCategory(String(req.params['id'])));
};

export const create = async (req: Request, res: Response) => {
    res.status(201).json(await service.createCategory(req.body));
};

export const update = async (req: Request, res: Response) => {
    res.json(await service.updateCategory(String(req.params['id']), req.body));
};

export const remove = async (req: Request, res: Response) => {
    await service.deactivateCategory(String(req.params['id']));
    res.status(204).end();
};
