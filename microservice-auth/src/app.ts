import { config } from './config/index.js';
import express from 'express';
import cookieParser from 'cookie-parser';
import type { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { authRoutes } from './routes/auth.routes.js';
import { userRoutes } from './routes/user.routes.js';
import { roleRoutes } from './routes/role.routes.js';
import { personaRoutes } from './routes/persona.routes.js';

import { errorHandler } from './middlewares/error.middleware.js';
import { generalRateLimiter, authRateLimiter } from './middlewares/rate-limit.middleware.js';

const app = express();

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
app.use(cookieParser());
app.use(cors({
  origin: config.frontendUrl,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));

// Desactivar rate limiting en tests
const disableRateLimit = process.env.DISABLE_RATE_LIMIT === 'true';

app.use('/api/auth', disableRateLimit ? authRoutes : authRateLimiter, authRoutes);
app.use('/api/users', disableRateLimit ? userRoutes : generalRateLimiter, userRoutes);
app.use('/api/roles', disableRateLimit ? roleRoutes : generalRateLimiter, roleRoutes);
app.use('/api/personas', disableRateLimit ? personaRoutes : generalRateLimiter, personaRoutes);

app.use(errorHandler);

const PORT = config.port

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Microservicio Auth corriendo en http://localhost:${PORT}`);
});