import express from 'express';
import { vi } from 'vitest';

/**
 * Importa la app real (src/app.ts) interceptando listen() para no abrir un
 * puerto: devuelve la instancia de Express lista para supertest.
 */
export const loadApp = async (): Promise<express.Express> => {
    let captured: express.Express | undefined;
    vi.spyOn(express.application, 'listen').mockImplementation(function (this: express.Express) {
        captured = this;
        return {} as never;
    });
    vi.spyOn(console, 'log').mockImplementation(() => {});
    await import('../src/app.js');
    if (!captured) throw new Error('app.listen no fue llamado');
    return captured;
};
