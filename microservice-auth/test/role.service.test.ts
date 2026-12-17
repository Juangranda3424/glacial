import { describe, expect, it, vi } from 'vitest';
import { getRolesService } from '../src/services/role.service.js';
import { roleRepository } from '../src/repositories/role.repository.js';

describe('role.service.getRolesService', () => {
    it('lists all roles by default and forwards onlyActive', async () => {
        const list = vi.spyOn(roleRepository, 'list').mockResolvedValue([]);
        await getRolesService();
        await getRolesService(true);
        expect(list).toHaveBeenNthCalledWith(1, false);
        expect(list).toHaveBeenNthCalledWith(2, true);
    });
});
