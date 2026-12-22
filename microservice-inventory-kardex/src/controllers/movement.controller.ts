import type { Request, Response } from 'express';
import * as service from '../services/movement.service.js';
import { kardexQuerySchema, listMovementsQuerySchema } from '../dtos/movement.dto.js';
import { idParamSchema } from '../dtos/common.dto.js';
import { currentUser } from '../middlewares/auth.middleware.js';
import { logCrudOperation } from '../services/audit.service.js';

export const create = async (req: Request, res: Response) => {
    // El bodeguero sale del token, nunca del body
    const userId = currentUser(res).sub;
    const result = await service.registerMovement(req.body, userId);

    // Registrar auditoría para ajustes de inventario (RN-02)
    if (req.body.tipo_movimiento === 'AJUSTE_POSITIVO' || req.body.tipo_movimiento === 'AJUSTE_NEGATIVO') {
        await logCrudOperation({
            userId,
            entity: 'MOVIMIENTO_INVENTARIO',
            action: 'CREATE',
            newValue: {
                id_producto: req.body.id_producto,
                tipo_movimiento: req.body.tipo_movimiento,
                cantidad: req.body.cantidad,
                justificacion: req.body.observacion,
            },
            ip: req.ip ?? null,
        });
    }

    res.status(201).json(result);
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