import express from 'express';
import request from 'supertest';
import app from '../app.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import errorHandler from '../middleware/errorHandler.js';

describe('Backend API Foundation', () => {
  describe('GET /api/health', () => {
    it('returns HTTP 200 with expected operational payload and dynamic ISO timestamp', async () => {
      const response = await request(app).get('/api/health');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('API is running');
      expect(response.body.data).toMatchObject({
        application: 'Online Learning & Course Recommendation Platform',
        status: 'operational',
      });

      const parsedDate = new Date(response.body.data.timestamp);
      expect(Number.isNaN(parsedDate.getTime())).toBe(false);
      expect(parsedDate.toISOString()).toBe(response.body.data.timestamp);
    });
  });

  describe('Security & CORS Headers', () => {
    it('adds Helmet security headers and standard rate-limit headers', async () => {
      const response = await request(app).get('/api/health');

      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['content-security-policy']).toBeDefined();
      expect(response.headers['cross-origin-resource-policy']).toBe('same-origin');
      expect(response.headers['ratelimit-limit']).toBeDefined();
      expect(response.headers['ratelimit-remaining']).toBeDefined();
      expect(response.headers['x-ratelimit-limit']).toBeUndefined();
    });

    it('allows configured frontend origin with credentials', async () => {
      const response = await request(app)
        .get('/api/health')
        .set('Origin', 'http://localhost:5173');

      expect(response.status).toBe(200);
      expect(response.headers['access-control-allow-origin']).toBe(
        'http://localhost:5173'
      );
      expect(response.headers['access-control-allow-credentials']).toBe('true');
    });

    it('rejects disallowed browser origins with standardized 403 error', async () => {
      const response = await request(app)
        .get('/api/health')
        .set('Origin', 'https://unauthorized-origin.example.com');

      expect(response.status).toBe(403);
      expect(response.body).toEqual({
        success: false,
        message: 'Origin not allowed by CORS policy.',
        error: {
          code: 'CORS_ORIGIN_DENIED',
        },
      });
    });
  });

  describe('Not-Found & Error Handling', () => {
    it('returns HTTP 404 with standardized error format for unknown API routes', async () => {
      const response = await request(app).get('/api/non-existent-endpoint');

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        success: false,
        message: 'Route not found: /api/non-existent-endpoint',
        error: {
          code: 'ROUTE_NOT_FOUND',
          path: '/api/non-existent-endpoint',
        },
      });
    });

    it('returns HTTP 400 with standardized error format for malformed JSON', async () => {
      const response = await request(app)
        .post('/api/health')
        .set('Content-Type', 'application/json')
        .send('{"invalidJson": ');

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        success: false,
        message: 'Malformed JSON in request body.',
        error: {
          code: 'INVALID_JSON',
        },
      });
    });
  });

  describe('Rate Limiting', () => {
    it('returns HTTP 429 with standardized error response when threshold is exceeded', async () => {
      const limitedApp = express();
      limitedApp.use(
        '/api',
        createRateLimiter({ windowMs: 60_000, max: 2 })
      );
      limitedApp.get('/api/ping', (_req, res) => {
        res.status(200).json({ success: true });
      });
      limitedApp.use(errorHandler);

      const first = await request(limitedApp).get('/api/ping');
      const second = await request(limitedApp).get('/api/ping');
      const third = await request(limitedApp).get('/api/ping');

      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      expect(third.status).toBe(429);
      expect(third.body).toEqual({
        success: false,
        message: 'Too many requests, please try again later.',
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
        },
      });
    });
  });
});
