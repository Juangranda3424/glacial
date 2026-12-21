import type { Request, Response } from 'express';
import * as service from '../services/product.service.js';
import { listProductsQuerySchema } from '../dtos/product.dto.js';
import { currentUser, isStaff } from '../middlewares/auth.middleware.js';
import { logCrudOperation } from '../services/audit.service.js';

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
    const user = currentUser(res);
    const result = await service.createProduct(req.body, user.sub);
    await logCrudOperation({
        userId: user.sub,
        entity: 'PRODUCTO',
        action: 'CREATE',
        newValue: result,
        ip: req.ip ?? null,
    });
    res.status(201).json(result);
};

export const update = async (req: Request, res: Response) => {
    const user = currentUser(res);
    const id = String(req.params['id']);
    const oldProduct = await service.getProduct(id);
    const result = await service.updateProduct(id, req.body);
    await logCrudOperation({
        userId: user.sub,
        entity: 'PRODUCTO',
        action: 'UPDATE',
        oldValue: oldProduct,
        newValue: result,
        ip: req.ip ?? null,
    });
    res.json(result);
};

export const remove = async (req: Request, res: Response) => {
    const user = currentUser(res);
    const id = String(req.params['id']);
    const oldProduct = await service.getProduct(id);
    await service.deactivateProduct(id);
    await logCrudOperation({
        userId: user.sub,
        entity: 'PRODUCTO',
        action: 'DELETE',
        oldValue: oldProduct,
        ip: req.ip ?? null,
    });
    res.status(204).end();
};

export const upload3DModel = async (req: Request, res: Response) => {
    const user = currentUser(res);
    const productId = String(req.params['id']);

    if (!req.file) {
        res.status(400).json({ message: 'No se proporcionó ningún archivo' });
        return;
    }

    const fileUrl = await service.updateProduct3DModel(productId, req.file);

    await logCrudOperation({
        userId: user.sub,
        entity: 'PRODUCTO',
        action: 'UPDATE',
        newValue: { id: productId, url_modelo_3d: fileUrl },
        ip: req.ip ?? null,
    });

    res.json({ url_modelo_3d: fileUrl });
};