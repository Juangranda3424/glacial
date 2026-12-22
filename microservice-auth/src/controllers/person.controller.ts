import type { Request, Response } from 'express';
import { personRepository } from '../repositories/person.repository.js';
import { HttpError } from '../errors/http.error.js';
import type { NewPerson, Person } from '../entities/entity.person.js';

const findPerson = async (id: string): Promise<Person> => {
    const person = await personRepository.getById(id);
    if (!person) throw new HttpError(404, 'Persona no encontrada');
    return person;
};

export const list = async (req: Request, res: Response) => {
    res.json(
        await personRepository.list({
            page: Number(req.query['page']) || 1,
            limit: Number(req.query['limit']) || 20,
            onlyActive: req.query['onlyActive'] === 'true',
        })
    );
};

export const getById = async (req: Request, res: Response) => {
    res.json(await findPerson(String(req.params['id'])));
};

export const create = async (req: Request, res: Response) => {
    res.status(201).json(await personRepository.create(req.body as NewPerson));
};

export const update = async (req: Request, res: Response) => {
    const id = String(req.params['id']);
    await findPerson(id);
    res.json(await personRepository.update(id, req.body as Partial<Omit<Person, 'id_persona'>>));
};
