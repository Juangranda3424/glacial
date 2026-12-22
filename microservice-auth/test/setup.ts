import { generateKeyPairSync } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Las pruebas no deben usar las claves ni el .env reales del proyecto:
 * se genera un par RSA efímero por proceso y se apuntan las variables a él.
 * Además se fuerzan credenciales dummy de Supabase para que ningún test
 * pueda tocar la base de datos real.
 */
const keyDir = join(tmpdir(), `glacial-auth-keys-${process.pid}`);
mkdirSync(keyDir, { recursive: true });

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const privatePem = String(privateKey.export({ type: 'pkcs8', format: 'pem' }));
const publicPem = String(publicKey.export({ type: 'spki', format: 'pem' }));

const privatePath = join(keyDir, 'private.pem');
const publicPath = join(keyDir, 'public.pem');
writeFileSync(privatePath, privatePem);
writeFileSync(publicPath, publicPem);

process.env['PRIVATE_KEY'] = privatePath;
process.env['PUBLIC_KEY'] = publicPath;
process.env['URL_DOMAIN'] = 'http://localhost:5173';
process.env['SUPABASE_URL'] = 'https://test-project.supabase.co';
process.env['SUPABASE_URL_PUBLIC'] = 'https://test-project.supabase.co';
process.env['SUPABASE_SECRET_KEY'] = 'test-secret-key';
process.env['PORT_AUTH'] = '3001';
process.env['DISABLE_RATE_LIMIT'] = 'true';
