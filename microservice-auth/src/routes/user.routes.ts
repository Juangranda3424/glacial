import { Router } from 'express';
import * as controller from '../controllers/user.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { changePasswordSchema, createUserSchema, updateUserSchema } from '../dtos/user.dto.js';

export const userRoutes: Router = Router();

userRoutes.use(authenticate);

// Cualquier usuario con sesión 
// Nota: Van antes de /:id POR QUE sino se interpreta "me" como un id

userRoutes.get('/me', controller.me);
userRoutes.patch('/me/password', validate(changePasswordSchema), controller.changeMyPassword);

// Solo ADMIN y VENDEDOR (el vendedor necesita ver a sus clientes)
userRoutes.get('/', authorize('ADMIN', 'VENDEDOR'), controller.list);
userRoutes.post('/', authorize('ADMIN'), validate(createUserSchema), controller.create);
userRoutes.get('/:id', authorize('ADMIN'), controller.getById);
userRoutes.patch('/:id', authorize('ADMIN'), validate(updateUserSchema), controller.update);
