import { config } from './config/index.js';
import express from 'express';
import type { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { categoryRoutes } from './routes/category.routes.js';
import { productRoutes } from './routes/product.routes.js';
import { movementRoutes } from './routes/movement.routes.js';
import { kardexRoutes } from './routes/kardex.routes.js';
import { errorHandler } from './middlewares/error.middleware.js';
import { generalRateLimiter } from './middlewares/rate-limit.middleware.js';

const app = express();
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
  frameguard: { action: 'deny' },
  xssFilter: true,
  noSniff: true,
}));

app.use(express.json());
app.use(cors({
  origin: config.frontendUrl,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));

app.use('/api/categories', generalRateLimiter, categoryRoutes);
app.use('/api/products', generalRateLimiter, productRoutes);
app.use('/api/movements', generalRateLimiter, movementRoutes);
app.use('/api/kardex', generalRateLimiter, kardexRoutes);

app.use(errorHandler);

const PORT = config.port

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Microservicio Inventory Kardex corriendo en http://localhost:${PORT}`);
});
