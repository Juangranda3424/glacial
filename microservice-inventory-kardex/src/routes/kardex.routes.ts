import { Router } from 'express';
import * as controller from '../controllers/movement.controller.js';
import * as alerts from '../controllers/alert.controller.js';
import { authenticate, authorize, ROLES } from '../middlewares/auth.middleware.js';

export const kardexRoutes: Router = Router();

kardexRoutes.use(authenticate, authorize(ROLES.ADMIN, ROLES.BODEGUERO));

kardexRoutes.get('/alerts', alerts.list);
kardexRoutes.get('/:productId', controller.kardex);
