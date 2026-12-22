import rateLimit from 'express-rate-limit';

export const generalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { message: 'Demasiadas solicitudes desde esta IP, por favor intenta más tarde' },
  standardHeaders: true,
  legacyHeaders: false,
});
