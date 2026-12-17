import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';
import { config } from '../config/index.js';
import { HttpError } from '../errors/http.error.js';

/** Acepta una ruta a un .pem o el PEM completo en la variable (con \n escapados) */
export const loadPublicKey = (value: string): string =>
    value.includes('BEGIN PUBLIC KEY')
        ? value.replace(/\\n/g, '\n')
        : fs.readFileSync(path.resolve(value), 'utf-8');

const publicKey = loadPublicKey(config.jwt.publicKey);

/** Mismo payload que firma microservice-auth */
export interface TokenPayload {
    sub: string;
    name: string;
    user: string;
    roles: string[];
    type: 'access' | 'refresh';
}

/**
 * Este microservicio SOLO verifica: no tiene la llave privada.
 * Valida firma RS256, vencimiento y que sea un access token.
 */
export const verifyAccessToken = (token: string): TokenPayload => {
    const decoded = jwt.verify(token, publicKey, { algorithms: ['RS256'] }) as unknown as TokenPayload;
    if (decoded.type !== 'access') throw new HttpError(401, 'Token inválido');
    return decoded;
};
