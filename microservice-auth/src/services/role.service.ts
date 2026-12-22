import { roleRepository } from '../repositories/role.repository.js';

/** Lista los roles. Con true, solo los activos */
export const getRolesService = (onlyActive = false) => roleRepository.list(onlyActive);