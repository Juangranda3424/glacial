import type { Request, Response } from 'express';
import { z } from 'zod';
import { alertRepository } from '../repositories/alert.repository.js';
import { paginationSchema } from '../dtos/common.dto.js';

const querySchema = paginationSchema.extend({
    estado: z.enum(['PENDIENTE', 'RESUELTA']).optional(),
});

export const list = async (req: Request, res: Response) => {
    const { page, limit, estado } = querySchema.parse(req.query);
    res.json(await alertRepository.list(page, limit, estado));
};
