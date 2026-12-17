import express from 'express';
import type { Express, Request, Response } from 'express';
import cors from 'cors';

export interface AppOptions {
  frontendUrl: string;
}

export const createApp = ({ frontendUrl }: AppOptions): Express => {
  const app = express();

  app.disable('x-powered-by');

  app.use(express.json());
  app.use(cors({
    origin: frontendUrl,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true
  }));

  app.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'OK', timestamp: new Date().toISOString() });
  });

  return app;
};
