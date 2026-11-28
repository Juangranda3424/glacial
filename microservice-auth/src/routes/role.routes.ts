import { Router } from 'express';
import * as controller from '../controllers/role.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

export const roleRoutes: Router = Router();

roleRoutes.get('/', authenticate, authorize('ADMIN'), controller.list);
