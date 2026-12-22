import { Router } from 'express';
import * as controller from '../controllers/person.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { createPersonSchema, updatePersonSchema } from '../dtos/persona.dto.js';

export const personaRoutes: Router = Router();

personaRoutes.use(authenticate);

// El personal administrativo y de bodega puede gestionar personas
// (por ejemplo, al crear o editar proveedores).
personaRoutes.get('/', authorize('ADMIN', 'BODEGUERO'), controller.list);
personaRoutes.get('/:id', authorize('ADMIN', 'BODEGUERO'), controller.getById);
personaRoutes.post('/', authorize('ADMIN', 'BODEGUERO'), validate(createPersonSchema), controller.create);
personaRoutes.patch('/:id', authorize('ADMIN', 'BODEGUERO'), validate(updatePersonSchema), controller.update);
