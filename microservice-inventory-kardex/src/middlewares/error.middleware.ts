import type { ErrorRequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { ZodError } from 'zod';
import { HttpError } from '../errors/http.error.js';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    // Errores de Multer (subida de archivos)
    if (err?.name === 'MulterError') {
        if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(413).json({ message: 'El archivo excede el tamaño máximo de 3.5 MB' });
            return;
        }
        if (err.code === 'LIMIT_FILE_COUNT') {
            res.status(400).json({ message: 'Solo se permite subir un archivo a la vez' });
            return;
        }
        res.status(400).json({ message: 'Error al procesar el archivo' });
        return;
    }

    if (err instanceof ZodError) {
        res.status(400).json({
            message: 'Datos inválidos',
            errors: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
        });
        return;
    }
    if (err instanceof HttpError) {
        res.status(err.status).json({ message: err.message });
        return;
    }
    if (err instanceof jwt.JsonWebTokenError) {
        res.status(401).json({ message: 'Token inválido o vencido' });
        return;
    }
    // Errores propios de fn_registrar_movimiento (ver db/sql/002_inventory_kardex.sql)
    if (err?.code === 'GL001') {
        res.status(404).json({ message: 'Producto no encontrado o inactivo' });
        return;
    }
    if (err?.code === 'GL002') {
        res.status(409).json({ message: err.message });
        return;
    }
    // Códigos de PostgreSQL / Supabase
    if (err?.code === '23505') {
        res.status(409).json({ message: 'Ya existe un registro con esos datos' });
        return;
    }
    if (err?.code === '23503' || err?.code === '22P02' || err?.code === '22023' || err?.code === '23514') {
        res.status(400).json({ message: 'Referencia, identificador o valor inválido' });
        return;
    }
    if (err?.type === 'entity.parse.failed') {
        res.status(400).json({ message: 'JSON mal formado' });
        return;
    }
    console.error(err);
    res.status(500).json({ message: 'Error interno del servidor' });
};
