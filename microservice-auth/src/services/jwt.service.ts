import jwt, { type SignOptions } from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';
import { config } from '../config/index.js';
import { HttpError } from '../errors/http.error.js';
import type { SafeFullUser } from '../entities/entity.user.js';

const privateKey = fs.readFileSync(path.resolve(config.jwt.privateKey), 'utf-8');
const publicKey = fs.readFileSync(path.resolve(config.jwt.publicKey), 'utf-8');

export interface TokenPayload {
    sub: string;
    name: string;
    user: string;
    roles: string[];
    type: 'access' | 'refresh';
}

const sign = (
    profile: SafeFullUser,
    type: TokenPayload['type'],
    expiresIn: NonNullable<SignOptions['expiresIn']>
): string => {
    const payload: TokenPayload = {
        sub: profile.id_usuario,
        name: `${profile.persona.nombres} ${profile.persona.apellidos}`,
        user: profile.username,
        // Solo asignaciones activas de roles activos
        roles: profile.roles.filter((r) => r.estado && r.rol.estado).map((r) => r.rol.nombre),
        type,
    };
    return jwt.sign(payload, privateKey, { algorithm: 'RS256', expiresIn });
};

export const generateAccessToken = (profile: SafeFullUser): string =>
    sign(profile, 'access', '15m');

export const generateRefreshToken = (profile: SafeFullUser): string =>
    sign(profile, 'refresh', '7d');

/** Verifica firma, vencimiento y tipo de token */
const verify = (token: string, type: TokenPayload['type']): TokenPayload => {
    const decoded = jwt.verify(token, publicKey, { algorithms: ['RS256'] }) as unknown as TokenPayload;
    if (decoded.type !== type) throw new HttpError(401, 'Token inválido');
    return decoded;
};

export const verifyAccessToken = (token: string) => verify(token, 'access');
export const verifyRefreshToken = (token: string) => verify(token, 'refresh');
