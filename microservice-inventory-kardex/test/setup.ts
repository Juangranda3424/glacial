import { generateKeyPairSync } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Genera un par RSA efímero para las pruebas y fuerza credenciales dummy de
 * Supabase: los tests nunca deben usar el .env ni la base de datos reales.
 */
const keyDir = join(tmpdir(), `glacial-kardex-keys-${process.pid}`);
mkdirSync(keyDir, { recursive: true });

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const privatePem = String(privateKey.export({ type: 'pkcs8', format: 'pem' }));
const publicPem = String(publicKey.export({ type: 'spki', format: 'pem' }));

const privatePath = join(keyDir, 'private.pem');
const publicPath = join(keyDir, 'public.pem');
writeFileSync(privatePath, privatePem);
writeFileSync(publicPath, publicPem);

process.env['PUBLIC_KEY'] = publicPath;
process.env['TEST_PRIVATE_KEY_PATH'] = privatePath;
process.env['URL_DOMAIN'] = 'http://localhost:5173';
process.env['SUPABASE_URL'] = 'https://test-project.supabase.co';
process.env['SUPABASE_URL_PUBLIC'] = 'https://test-project.supabase.co';
process.env['SUPABASE_SECRET_KEY'] = 'test-secret-key';
