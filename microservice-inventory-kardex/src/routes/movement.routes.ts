import { Router } from 'express';
import * as controller from '../controllers/movement.controller.js';
import { authenticate, authorize, ROLES } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { createMovementSchema } from '../dtos/movement.dto.js';

export const movementRoutes: Router = Router();
const staff = authorize(ROLES.ADMIN, ROLES.BODEGUERO);

movementRoutes.use(authenticate, staff);

movementRoutes.post('/', validate(createMovementSchema), controller.create);
movementRoutes.get('/', controller.list);
movementRoutes.get('/:id', controller.getById);
