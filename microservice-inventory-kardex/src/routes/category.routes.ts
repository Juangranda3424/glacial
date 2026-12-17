import { Router } from 'express';
import * as controller from '../controllers/category.controller.js';
import { authenticate, authorize, ROLES } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { createCategorySchema, updateCategorySchema } from '../dtos/category.dto.js';

export const categoryRoutes: Router = Router();
const staff = authorize(ROLES.ADMIN, ROLES.BODEGUERO);

categoryRoutes.use(authenticate);

categoryRoutes.get('/', controller.list);
categoryRoutes.get('/:id', controller.getById);
categoryRoutes.post('/', staff, validate(createCategorySchema), controller.create);
categoryRoutes.patch('/:id', staff, validate(updateCategorySchema), controller.update);
categoryRoutes.delete('/:id', staff, controller.remove);
