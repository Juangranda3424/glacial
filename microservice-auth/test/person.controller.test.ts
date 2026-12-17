import { describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { create, getById, list, update } from '../src/controllers/person.controller.js';
import { personRepository } from '../src/repositories/person.repository.js';
import type { Person } from '../src/entities/entity.person.js';

const buildRes = () => {
    const res = {
        status: vi.fn(),
        json: vi.fn(),
    };
    res.status.mockReturnValue(res);
    res.json.mockReturnValue(res);
    return res;
};

const person: Person = {
    id_persona: '22222222-2222-2222-2222-222222222222',
    identificacion: '1712345678',
    nombres: 'Ana',
    apellidos: 'Pérez',
    correo: 'ana@example.com',
    telefono: null,
    direccion: null,
    estado: true,
};

describe('person.controller', () => {
    it('list traduce los parámetros de paginación', async () => {
        const page = { data: [person], total: 1, page: 2, limit: 50 };
        const listMock = vi.spyOn(personRepository, 'list').mockResolvedValue(page);
        const res = buildRes();

        await list(
            { query: { page: '2', limit: '50', onlyActive: 'true' } } as unknown as Request,
            res as unknown as Response
        );

        expect(listMock).toHaveBeenCalledWith({ page: 2, limit: 50, onlyActive: true });
        expect(res.json).toHaveBeenCalledWith(page);
    });

    it('getById responde 404 si la persona no existe', async () => {
        vi.spyOn(personRepository, 'getById').mockResolvedValue(null);
        const res = buildRes();

        await expect(
            getById({ params: { id: 'x' } } as unknown as Request, res as unknown as Response)
        ).rejects.toMatchObject({ status: 404, message: 'Persona no encontrada' });
        expect(res.json).not.toHaveBeenCalled();
    });

    it('create responde 201 con la persona creada', async () => {
        const createMock = vi.spyOn(personRepository, 'create').mockResolvedValue(person);
        const res = buildRes();
        const body = {
            identificacion: person.identificacion,
            nombres: person.nombres,
            apellidos: person.apellidos,
        };

        await create({ body } as unknown as Request, res as unknown as Response);

        expect(createMock).toHaveBeenCalledWith(body);
        expect(res.status).toHaveBeenCalledWith(201);
        expect(res.json).toHaveBeenCalledWith(person);
    });

    it('update exige que la persona exista antes de modificarla', async () => {
        vi.spyOn(personRepository, 'getById').mockResolvedValue(null);
        const updateMock = vi.spyOn(personRepository, 'update');
        const res = buildRes();

        await expect(
            update(
                { params: { id: 'x' }, body: { telefono: '0999999999' } } as unknown as Request,
                res as unknown as Response
            )
        ).rejects.toMatchObject({ status: 404 });
        expect(updateMock).not.toHaveBeenCalled();
    });
});
