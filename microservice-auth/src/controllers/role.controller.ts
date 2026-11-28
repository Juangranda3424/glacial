import type { Request, Response } from 'express';
import { getRolesService } from '../services/role.service.js';

export const list = async (req: Request, res: Response) => {
    res.json(await getRolesService(req.query['onlyActive'] === 'true'));
};
