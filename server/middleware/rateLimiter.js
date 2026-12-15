import rateLimit from 'express-rate-limit';
import env from '../config/env.js';

export const createRateLimiter = (overrides = {}) =>
  rateLimit({
    windowMs: env.rateLimitWindowMs,
    max: env.rateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message: 'Too many requests, please try again later.',
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
        },
      });
    },
    ...overrides,
  });

export const apiRateLimiter = createRateLimiter();

export default apiRateLimiter;
