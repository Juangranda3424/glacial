import type { Request, RequestHandler } from 'express';
import multer from 'multer';

export const MAX_FILE_SIZE = 3.5 * 1024 * 1024; // 3.5 MB
export const ALLOWED_MIME_TYPES: readonly string[] = [
  'model/gltf-binary',
  'model/gltf+json',
  'application/octet-stream',
];

export const ALLOWED_EXTENSIONS: readonly string[] = ['.glb', '.gltf'];

export const storage = multer.memoryStorage();

export const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  callback: multer.FileFilterCallback
) => {
  const originalName = file.originalname.toLowerCase();
  const hasValidExtension = ALLOWED_EXTENSIONS.some(ext => originalName.endsWith(ext));

  if (!hasValidExtension) {
    callback(new Error('Solo se permiten archivos .glb o .gltf'));
    return;
  }

  const mimeType = file.mimetype.toLowerCase();
  const hasValidMimeType =
    ALLOWED_MIME_TYPES.includes(mimeType) ||
    (mimeType === 'application/octet-stream' && hasValidExtension);

  if (!hasValidMimeType) {
    callback(new Error('Tipo de archivo no válido. Se esperaba un archivo 3D (.glb/.gltf)'));
    return;
  }

  callback(null, true);
};

export const upload3DMiddleware: RequestHandler = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
  fileFilter,
}).single('model');