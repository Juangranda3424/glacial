import { config } from './config/index.js';
import express from 'express';
import type { Request, Response } from 'express';
import cors from 'cors';
import { categoryRoutes } from './routes/category.routes.js';
import { productRoutes } from './routes/product.routes.js';
import { movementRoutes } from './routes/movement.routes.js';
import { kardexRoutes } from './routes/kardex.routes.js';
import { errorHandler } from './middlewares/error.middleware.js';

const app = express();
app.disable('x-powered-by');

app.use(express.json());
app.use(cors({
  origin: config.frontendUrl,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));

app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/movements', movementRoutes);
app.use('/api/kardex', kardexRoutes);

app.use(errorHandler);

const PORT = config.port

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Microservicio Inventory Kardex corriendo en http://localhost:${PORT}`);
});
