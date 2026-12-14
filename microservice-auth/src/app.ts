import { config } from './config/index.js';
import express from 'express';
import cookieParser from 'cookie-parser';
import type { Request, Response } from 'express';
import cors from 'cors';
import { authRoutes } from './routes/auth.routes.js';
import { userRoutes } from './routes/user.routes.js';
import { roleRoutes } from './routes/role.routes.js';
import { personaRoutes } from './routes/persona.routes.js';

import { errorHandler } from './middlewares/error.middleware.js';

const app = express();

app.use(express.json());
app.use(cookieParser());
app.use(cors({
  origin: config.frontendUrl,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/personas', personaRoutes);

app.use(errorHandler);

const PORT = config.port

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Microservicio Auth corriendo en http://localhost:${PORT}`);
});