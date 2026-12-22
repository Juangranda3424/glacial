import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import type { Application } from 'express';
import { calls, opArgs, resetSupabase, setHandler } from './supabase.mock.js';
import type { Call, Result } from './supabase.mock.js';
import { generateAccessToken, generateRefreshToken } from '../src/services/jwt.service.js';
import { hashPassword } from '../src/services/hash.service.js';
import { buildProfile } from './fixtures.js';
import { personRepository } from '../src/repositories/person.repository.js';
import * as authService from '../src/services/auth.service.js';
import * as auditService from '../src/services/audit.service.js';

vi.mock('../src/config/supabase.js', async () => {
    const m = await import('./supabase.mock.js');
    return { supabase: m.fakeSupabase };
});

let app: Application;
let listenCalls: unknown[][] = [];

beforeAll(async () => {
    // app.ts calls listen() at import time: replace it so no port is bound
    // app.ts does not export the app, so it is captured from the listen() receiver
    vi.spyOn(express.application, 'listen').mockImplementation((function (this: Application, ...args: unknown[]) {
        app = this;
        listenCalls.push(args);
        const cb = args.find((a) => typeof a === 'function') as (() => void) | undefined;
        vi.spyOn(console, 'log').mockImplementation(() => undefined);
        cb?.();
        return {} as never;
    }) as never);
    await import('../src/app.js');
});

const admin = buildProfile([{ estado: true, nombre: 'ADMIN', rolEstado: true }]);
const adminToken = () => generateAccessToken(admin);
const bearer = (roles: string[]) =>
    `Bearer ${generateAccessToken(buildProfile(roles.map((nombre) => ({ estado: true, nombre, rolEstado: true }))))}`;

const safeUser = {
    id_usuario: admin.id_usuario,
    id_persona: admin.id_persona,
    username: 'ana',
    estado: true,
    fecha_creacion: admin.fecha_creacion,
};

const select = (c: Call) => String(opArgs(c, 'select')?.[0] ?? '');
const isFull = (c: Call) => select(c).includes('persona:persona');

beforeEach(() => {
    resetSupabase();
});

describe('app wiring', () => {
    it('listens on the configured port at import', () => {
        expect(listenCalls).toHaveLength(1);
        expect(listenCalls[0]?.[0]).toBe(3001);
    });

    it('GET /health answers OK', async () => {
        const res = await request(app).get('/health');
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('OK');
        expect(Date.parse(res.body.timestamp)).not.toBeNaN();
    });

    it('applies CORS for the configured frontend origin', async () => {
        const res = await request(app)
            .options('/api/auth/login')
            .set('Origin', 'http://localhost:5173')
            .set('Access-Control-Request-Method', 'POST');
        expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
        expect(res.headers['access-control-allow-credentials']).toBe('true');
    });

    it('returns 400 for malformed JSON', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .set('Content-Type', 'application/json')
            .send('{bad');
        expect(res.status).toBe(400);
        expect(res.body).toEqual({ message: 'JSON mal formado' });
    });
});

describe('POST /api/auth/register', () => {
    const body = {
        username: 'ana',
        password: 'ClaveSegura123',
        person: { identificacion: '1234567890', nombres: 'Ana', apellidos: 'Pérez' },
    };

    it('creates a CLIENTE account and sets the refresh cookie', async () => {
        resetSupabase();
        const createdUser = {
            ...safeUser,
            persona: {
                id_persona: admin.id_persona,
                identificacion: '1234567890',
                nombres: 'Ana',
                apellidos: 'Pérez',
                correo: null,
                telefono: null,
                direccion: null,
            },
            roles: [{ estado: true, rol: { id_rol: 'role-client', nombre: 'CLIENTE', estado: true } }],
        };
        const createPersonSpy = vi.spyOn(personRepository, 'create').mockResolvedValue({
            id_persona: admin.id_persona,
            identificacion: '1234567890',
            nombres: 'Ana',
            apellidos: 'Pérez',
            correo: null,
            telefono: null,
            direccion: null,
        });
        setHandler((c) => {
            if (c.table === 'usuario' && opArgs(c, 'insert')) return { data: createdUser };
            if (c.table === 'usuario' && isFull(c)) return { data: createdUser };
            if (c.table === 'usuario') return { count: 0 };
            if (c.table === 'rol') return { data: { id_rol: 'role-client', nombre: 'CLIENTE', estado: true } };
            if (c.table === 'persona') return { data: null };
            if (c.table === 'usuariorol' && opArgs(c, 'insert')) return { data: { estado: true } };
            return { data: null };
        });

        const res = await request(app).post('/api/auth/register').send(body);

        expect(res.status).toBe(201);
        expect(typeof res.body.accessToken).toBe('string');
        const cookie = String(res.headers['set-cookie']);
        expect(cookie).toContain('refreshToken=');
        expect(cookie).toContain('HttpOnly');
        expect(cookie).toContain('Path=/api/auth');
        const userInsert = calls.find((c) => c.table === 'usuario' && opArgs(c, 'insert'));
        expect(opArgs(userInsert, 'insert')?.[0]).toMatchObject({ username: 'ana' });
        expect(String((opArgs(userInsert, 'insert')?.[0] as { password_hash: string }).password_hash)).toMatch(/^\$2/);
    });

    it('answers 409 when the username exists', async () => {
        setHandler(() => ({ count: 1 }));
        const res = await request(app).post('/api/auth/register').send(body);
        expect(res.status).toBe(409);
        expect(res.body.message).toMatch(/usuario.*registrado/i);
    });

    it('answers 400 with field errors for an invalid body', async () => {
        const res = await request(app).post('/api/auth/register').send({ username: 'a', password: 'short' });
        expect(res.status).toBe(400);
        expect(res.body.message).toBe('Datos inválidos');
        expect(res.body.errors.map((e: { field: string }) => e.field)).toEqual(
            expect.arrayContaining(['username', 'password', 'person'])
        );
        expect(calls).toHaveLength(0);
    });

    it('maps a database unique violation to 409', async () => {
        setHandler(() => ({ error: { code: '23505' } }));
        const res = await request(app).post('/api/auth/register').send(body);
        expect(res.status).toBe(409);
        expect(res.body.message).toBe('Ya existe un registro con esos datos');
    });
});

describe('POST /api/auth/login', () => {
    it('logs in with valid credentials', async () => {
        const hash = await hashPassword('ClaveSegura123');
        setHandler((c) => {
            if (isFull(c)) return { data: admin };
            return { data: { id_usuario: admin.id_usuario, password_hash: hash } };
        });
        const res = await request(app).post('/api/auth/login').send({ username: 'ana', password: 'ClaveSegura123' });
        expect(res.status).toBe(200);
        expect(res.body.accessToken).toBeTruthy();
        expect(String(res.headers['set-cookie'])).toContain('refreshToken=');
    });

    it('rejects a wrong password with 401', async () => {
        const hash = await hashPassword('other-password');
        setHandler(() => ({ data: { id_usuario: admin.id_usuario, password_hash: hash } }));
        const res = await request(app).post('/api/auth/login').send({ username: 'ana', password: 'bad' });
        expect(res.status).toBe(401);
        expect(res.body).toEqual({ message: 'Credenciales inválidas' });
    });

    it('rejects extra fields (strict schema) with 400', async () => {
        const res = await request(app).post('/api/auth/login').send({ username: 'a', password: 'b', role: 'ADMIN' });
        expect(res.status).toBe(400);
    });

    it('answers 500 and hides the detail on an unexpected error', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        setHandler(() => ({ error: new Error('db down') }));
        const res = await request(app).post('/api/auth/login').send({ username: 'a', password: 'b' });
        expect(res.status).toBe(500);
        expect(res.body).toEqual({ message: 'Error interno del servidor' });
    });
});

describe('POST /api/auth/refresh and /logout', () => {
    it('answers 401 without the cookie', async () => {
        const res = await request(app).post('/api/auth/refresh');
        expect(res.status).toBe(401);
        expect(res.body.message).toBe('Sesión no iniciada');
    });

    it('issues a new access token from a valid refresh cookie', async () => {
        setHandler(() => ({ data: admin }));
        const res = await request(app)
            .post('/api/auth/refresh')
            .set('Cookie', `refreshToken=${generateRefreshToken(admin)}`);
        expect(res.status).toBe(200);
        expect(res.body.accessToken).toBeTruthy();
    });

    it('rejects an access token used as refresh', async () => {
        const res = await request(app).post('/api/auth/refresh').set('Cookie', `refreshToken=${adminToken()}`);
        expect(res.status).toBe(401);
        expect(res.body.message).toBe('Token inválido');
    });

    it('rejects a garbage refresh token', async () => {
        const res = await request(app).post('/api/auth/refresh').set('Cookie', 'refreshToken=garbage');
        expect(res.status).toBe(401);
        expect(res.body.message).toBe('Token inválido o vencido');
    });

    it('logout clears the cookie', async () => {
        const res = await request(app).post('/api/auth/logout');
        expect(res.status).toBe(204);
        expect(String(res.headers['set-cookie'])).toContain('refreshToken=;');
    });
});

describe('/api/users', () => {
    it('requires a bearer token', async () => {
        const res = await request(app).get('/api/users/me');
        expect(res.status).toBe(401);
        expect(res.body.message).toBe('Token requerido');
    });

    it('GET /me returns the current profile', async () => {
        setHandler(() => ({ data: admin }));
        const res = await request(app).get('/api/users/me').set('Authorization', `Bearer ${adminToken()}`);
        expect(res.status).toBe(200);
        expect(res.body.username).toBe('ana');
    });

    it('GET /me answers 404 when the user no longer exists', async () => {
        setHandler(() => ({ data: null }));
        const res = await request(app).get('/api/users/me').set('Authorization', `Bearer ${adminToken()}`);
        expect(res.status).toBe(404);
    });

    it('GET / lists users for ADMIN with pagination query', async () => {
        setHandler(() => ({ data: [admin], count: 1 }));
        const res = await request(app)
            .get('/api/users?page=2&limit=5&onlyActive=true')
            .set('Authorization', bearer(['ADMIN']));
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ data: [admin], total: 1, page: 2, limit: 5 });
        expect(opArgs(calls[0], 'range')).toEqual([5, 9]);
    });

    it('GET / uses default pagination for VENDEDOR and forbids CLIENTE', async () => {
        setHandler(() => ({ data: [], count: 0 }));
        const ok = await request(app).get('/api/users').set('Authorization', bearer(['VENDEDOR']));
        expect(ok.body).toMatchObject({ page: 1, limit: 20 });
        const denied = await request(app).get('/api/users').set('Authorization', bearer(['CLIENTE']));
        expect(denied.status).toBe(403);
        expect(denied.body.message).toBe('No tienes permiso');
    });

    it('GET /:id is ADMIN-only and 404s for unknown ids', async () => {
        setHandler(() => ({ data: admin }));
        const ok = await request(app).get('/api/users/abc').set('Authorization', bearer(['ADMIN']));
        expect(ok.status).toBe(200);
        expect((await request(app).get('/api/users/abc').set('Authorization', bearer(['VENDEDOR']))).status).toBe(403);
        setHandler(() => ({ data: null }));
        expect((await request(app).get('/api/users/abc').set('Authorization', bearer(['ADMIN']))).status).toBe(404);
    });

    it('POST / crea un usuario (solo ADMIN) y registra auditoría', async () => {
        const created = { id_usuario: 'new-user', username: 'nuevo' };
        const createSpy = vi.spyOn(authService, 'createUserByAdmin').mockResolvedValue(created as any);
        const auditSpy = vi.spyOn(auditService, 'logCrudOperation').mockResolvedValue(undefined);

        const res = await request(app)
            .post('/api/users')
            .set('Authorization', bearer(['ADMIN']))
            .send({
                username: 'nuevo',
                password: 'ClaveSegura123',
                roleId: '11111111-1111-4111-8111-111111111111',
                person: { identificacion: '1234567890', nombres: 'Ana', apellidos: 'Pérez' },
            });

        expect(res.status).toBe(201);
        expect(res.body).toEqual(created);
        expect(createSpy).toHaveBeenCalledTimes(1);
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                entity: 'USUARIO',
                action: 'CREATE',
                newValue: created,
            })
        );
    });

    it('PATCH /:id updates user, person, password and roles', async () => {
        const assigned = [
            { id_rol: 'keep', estado: true },
            { id_rol: 'drop', estado: true },
        ];
        setHandler((c) => {
            if (c.table === 'usuario' && isFull(c)) return { data: admin };
            if (c.table === 'usuario' && opArgs(c, 'update')) return { data: safeUser };
            if (c.table === 'usuario') return { data: safeUser };
            if (c.table === 'persona') return { data: { id_persona: admin.id_persona } };
            if (c.table === 'usuariorol' && opArgs(c, 'update') && !opArgs(c, 'select')) return { error: null };
            if (c.table === 'usuariorol' && select(c).includes('rol:rol')) return { data: assigned };
            if (c.table === 'usuariorol') return { data: { estado: true } };
            return { data: null };
        });
        const res = await request(app)
            .patch('/api/users/abc')
            .set('Authorization', bearer(['ADMIN']))
            .send({
                username: 'nuevo',
                estado: false,
                password: 'NuevaClave123',
                person: { nombres: 'Nueva' },
                roleIds: ['11111111-1111-4111-8111-111111111111'],
            });
        expect(res.status).toBe(200);
        const tables = calls.map((c) => c.table);
        expect(tables).toContain('persona');
        expect(tables).toContain('usuariorol');
    });

    it('PATCH /:id validates the body (invalid roleIds)', async () => {
        setHandler(() => ({ data: admin }));
        const res = await request(app)
            .patch('/api/users/abc')
            .set('Authorization', bearer(['ADMIN']))
            .send({ roleIds: ['not-a-uuid'] });
        expect(res.status).toBe(400);
    });

    it('PATCH /me/password changes the password when the current one matches', async () => {
        const hash = await hashPassword('ActualClave123');
        setHandler((c) => {
            if (isFull(c)) return { data: admin };
            if (opArgs(c, 'update')) return { error: null };
            return { data: { id_usuario: admin.id_usuario, password_hash: hash } };
        });
        const res = await request(app)
            .patch('/api/users/me/password')
            .set('Authorization', `Bearer ${adminToken()}`)
            .send({ currentPassword: 'ActualClave123', newPassword: 'NuevaClave456' });
        expect(res.status).toBe(204);
        const update = calls.find((c) => opArgs(c, 'update'));
        expect((opArgs(update, 'update')?.[0] as { password_hash: string }).password_hash).toMatch(/^\$2/);
    });

    it('PATCH /me/password answers 400 for a wrong current password', async () => {
        const hash = await hashPassword('Otra12345678');
        setHandler(() => ({ data: { id_usuario: admin.id_usuario, password_hash: hash } }));
        const res = await request(app)
            .patch('/api/users/me/password')
            .set('Authorization', `Bearer ${adminToken()}`)
            .send({ currentPassword: 'wrong', newPassword: 'NuevaClave456' });
        expect(res.status).toBe(400);
        expect(res.body.message).toBe('La contraseña actual no es correcta');
    });
});

describe('/api/roles', () => {
    it('lists roles for ADMIN (all, and onlyActive)', async () => {
        setHandler(() => ({ data: [{ id_rol: 'r1', nombre: 'ADMIN' }] }));
        const all = await request(app).get('/api/roles').set('Authorization', bearer(['ADMIN']));
        expect(all.status).toBe(200);
        expect(all.body).toHaveLength(1);
        expect(opArgs(calls[0], 'eq')).toBeUndefined();
        await request(app).get('/api/roles?onlyActive=true').set('Authorization', bearer(['ADMIN']));
        expect(opArgs(calls[1], 'eq')).toEqual(['estado', true]);
    });

    it('forbids non-admins and anonymous callers', async () => {
        expect((await request(app).get('/api/roles').set('Authorization', bearer(['VENDEDOR']))).status).toBe(403);
        expect((await request(app).get('/api/roles')).status).toBe(401);
    });
});

describe('/api/personas', () => {
    const person = { id_persona: 'p1', nombres: 'Ana' };
    const personBody = { identificacion: '1234567890', nombres: 'Ana', apellidos: 'Pérez' };

    it('is forbidden for CLIENTE', async () => {
        const res = await request(app).get('/api/personas').set('Authorization', bearer(['CLIENTE']));
        expect(res.status).toBe(403);
    });

    it('GET / lists with pagination', async () => {
        setHandler(() => ({ data: [person], count: 1 }));
        const res = await request(app).get('/api/personas?page=1&limit=10').set('Authorization', bearer(['BODEGUERO']));
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ data: [person], total: 1, page: 1, limit: 10 });
    });

    it('GET / usa paginación por defecto', async () => {
        setHandler(() => ({ data: [], count: 0 }));
        const res = await request(app).get('/api/personas').set('Authorization', bearer(['ADMIN']));
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ page: 1, limit: 20 });
    });

    it('GET /:id returns the person or 404', async () => {
        setHandler(() => ({ data: person }));
        expect((await request(app).get('/api/personas/p1').set('Authorization', bearer(['ADMIN']))).body).toEqual(person);
        setHandler(() => ({ data: null }));
        const res = await request(app).get('/api/personas/p1').set('Authorization', bearer(['ADMIN']));
        expect(res.status).toBe(404);
        expect(res.body.message).toBe('Persona no encontrada');
    });

    it('POST / creates a person (201) and validates the body', async () => {
        setHandler(() => ({ data: person }));
        const ok = await request(app).post('/api/personas').set('Authorization', bearer(['ADMIN'])).send(personBody);
        expect(ok.status).toBe(201);
        const bad = await request(app).post('/api/personas').set('Authorization', bearer(['ADMIN'])).send({ nombres: 'x' });
        expect(bad.status).toBe(400);
    });

    it('PATCH /:id updates an existing person and 404s otherwise', async () => {
        setHandler(() => ({ data: person }));
        const ok = await request(app).patch('/api/personas/p1').set('Authorization', bearer(['ADMIN'])).send({ nombres: 'Nueva' });
        expect(ok.status).toBe(200);
        expect(calls.some((c) => opArgs(c, 'update'))).toBe(true);
        setHandler(() => ({ data: null }));
        const missing = await request(app).patch('/api/personas/p1').set('Authorization', bearer(['ADMIN'])).send({ nombres: 'Nueva' });
        expect(missing.status).toBe(404);
    });

    it('maps an invalid identifier error (22P02) to 400', async () => {
        setHandler((): Result => ({ error: { code: '22P02' } }));
        const res = await request(app).get('/api/personas/not-uuid').set('Authorization', bearer(['ADMIN']));
        expect(res.status).toBe(400);
        expect(res.body.message).toBe('Referencia o identificador inválido');
    });
});
