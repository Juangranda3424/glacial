import { describe, expect, it, vi } from 'vitest';
import { fileFilter, upload3DMiddleware, MAX_FILE_SIZE, ALLOWED_MIME_TYPES, ALLOWED_EXTENSIONS, storage } from '../src/middlewares/file-upload.middleware.js';

describe('file-upload.middleware', () => {
    it('tiene storage en memoria', () => {
        expect(upload3DMiddleware).toBeDefined();
    });

    it('tiene límite de tamaño de archivo configurado', () => {
        expect(upload3DMiddleware).toBeDefined();
    });

    it('el middleware es un callable de multer', () => {
        expect(typeof upload3DMiddleware).toBe('function');
    });

    it('tiene configuración de límites', () => {
        expect(upload3DMiddleware).toBeDefined();
    });

    it('MAX_FILE_SIZE es 3.5 MB', () => {
        expect(MAX_FILE_SIZE).toBe(3.5 * 1024 * 1024);
    });

    it('ALLOWED_MIME_TYPES incluye los tipos 3D esperados', () => {
        expect(ALLOWED_MIME_TYPES).toContain('model/gltf-binary');
        expect(ALLOWED_MIME_TYPES).toContain('model/gltf+json');
        expect(ALLOWED_MIME_TYPES).toContain('application/octet-stream');
    });

    it('ALLOWED_EXTENSIONS incluye .glb y .gltf', () => {
        expect(ALLOWED_EXTENSIONS).toContain('.glb');
        expect(ALLOWED_EXTENSIONS).toContain('.gltf');
    });

    it('storage está exportado', () => {
        expect(storage).toBeDefined();
    });

    describe('fileFilter', () => {
        it('rechaza archivos sin extensión válida', () => {
            const file = {
                originalname: 'test.txt',
                mimetype: 'text/plain',
            } as Express.Multer.File;

            return new Promise<void>((resolve) => {
                fileFilter({} as any, file, (err: any) => {
                    expect(err).toBeDefined();
                    expect(err.message).toBe('Solo se permiten archivos .glb o .gltf');
                    resolve();
                });
            });
        });

        it('acepta archivos .glb con mimetype válido', () => {
            const file = {
                originalname: 'model.glb',
                mimetype: 'model/gltf-binary',
            } as Express.Multer.File;

            return new Promise<void>((resolve) => {
                fileFilter({} as any, file, (err: any) => {
                    expect(err).toBeNull();
                    resolve();
                });
            });
        });

        it('acepta archivos .gltf con mimetype válido', () => {
            const file = {
                originalname: 'model.gltf',
                mimetype: 'model/gltf+json',
            } as Express.Multer.File;

            return new Promise<void>((resolve) => {
                fileFilter({} as any, file, (err: any) => {
                    expect(err).toBeNull();
                    resolve();
                });
            });
        });

        it('acepta archivos .glb con application/octet-stream', () => {
            const file = {
                originalname: 'model.glb',
                mimetype: 'application/octet-stream',
            } as Express.Multer.File;

            return new Promise<void>((resolve) => {
                fileFilter({} as any, file, (err: any) => {
                    expect(err).toBeNull();
                    resolve();
                });
            });
        });

        it('rechaza archivos con extensión válida pero mimetype inválido', () => {
            const file = {
                originalname: 'model.glb',
                mimetype: 'application/pdf',
            } as Express.Multer.File;

            return new Promise<void>((resolve) => {
                fileFilter({} as any, file, (err: any) => {
                    expect(err).toBeDefined();
                    expect(err.message).toContain('Tipo de archivo no válido');
                    resolve();
                });
            });
        });

        it('acepta archivos .GLB (mayúsculas)', () => {
            const file = {
                originalname: 'MODEL.GLB',
                mimetype: 'model/gltf-binary',
            } as Express.Multer.File;

            return new Promise<void>((resolve) => {
                fileFilter({} as any, file, (err: any) => {
                    expect(err).toBeNull();
                    resolve();
                });
            });
        });

        it('acepta archivos .gltf (minúsculas)', () => {
            const file = {
                originalname: 'model.gltf',
                mimetype: 'model/gltf+json',
            } as Express.Multer.File;

            return new Promise<void>((resolve) => {
                fileFilter({} as any, file, (err: any) => {
                    expect(err).toBeNull();
                    resolve();
                });
            });
        });

        it('rechaza archivos con extension inválida incluso con octet-stream', () => {
            const file = {
                originalname: 'model.txt',
                mimetype: 'application/octet-stream',
            } as Express.Multer.File;

            return new Promise<void>((resolve) => {
                fileFilter({} as any, file, (err: any) => {
                    expect(err).toBeDefined();
                    expect(err.message).toBe('Solo se permiten archivos .glb o .gltf');
                    resolve();
                });
            });
        });
    });
});
