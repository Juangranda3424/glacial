import { Router } from 'express';
import * as controller from '../controllers/product.controller.js';
import { authenticate, authorize, ROLES } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { createProductSchema, updateProductSchema } from '../dtos/product.dto.js';

export const productRoutes: Router = Router();
const staff = authorize(ROLES.ADMIN, ROLES.BODEGUERO);

productRoutes.use(authenticate);

productRoutes.get('/', controller.list);
productRoutes.get('/:id', controller.getById);
productRoutes.post('/', staff, validate(createProductSchema), controller.create);
productRoutes.patch('/:id', staff, validate(updateProductSchema), controller.update);
productRoutes.delete('/:id', staff, controller.remove);
