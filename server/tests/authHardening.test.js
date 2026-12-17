import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import env from '../config/env.js';
import { defaultLoginTracker } from '../middleware/loginThrottle.js';
import User from '../models/User.js';
import { redactSensitiveFields } from '../utils/securityLogger.js';
import { signAuthToken } from '../utils/token.js';

const CSRF_VALUE = 'b'.repeat(64);
const CSRF_COOKIE = `${env.csrfCookieName}=${CSRF_VALUE}`;

describe('Authentication Security Hardening (Phase 5 Task 4)', () => {
  beforeEach(() => {
    defaultLoginTracker.resetAll();
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Password Policy & Consent Validation', () => {
    it('rejects common blocklisted passwords', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .set('Cookie', [CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({
          name: 'Akash Das',
          email: 'akash@example.com',
          password: 'Password123!',
          confirmPassword: 'Password123!',
          acceptedTerms: true,
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(
        response.body.error.details.some((d) =>
          d.message.includes('too common')
        )
      ).toBe(true);
    });

    it('rejects mismatched confirmPassword and missing acceptedTerms', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .set('Cookie', [CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({
          name: 'Akash Das',
          email: 'akash@example.com',
          password: 'StrongPass#2026',
          confirmPassword: 'MismatchPass#2026',
          acceptedTerms: false,
        });

      expect(response.status).toBe(400);
      const messages = response.body.error.details.map((d) => d.message);
      expect(messages).toContain('Passwords do not match.');
      expect(messages).toContain(
        'You must accept the Terms of Service and Privacy Policy.'
      );
    });
  });

  describe('CSRF Protection', () => {
    it('issues CSRF token via GET /api/auth/csrf and rejects missing/mismatched CSRF tokens on POST', async () => {
      const csrfRes = await request(app).get('/api/auth/csrf');
      expect(csrfRes.status).toBe(200);
      expect(csrfRes.body.data.csrfToken).toBeTruthy();
      expect(csrfRes.headers['cache-control']).toContain('no-store');

      const missingCsrf = await request(app)
        .post('/api/auth/logout')
        .send({});
      expect(missingCsrf.status).toBe(403);
      expect(missingCsrf.body.error.code).toBe('CSRF_TOKEN_INVALID');

      const mismatchedCsrf = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', [CSRF_COOKIE])
        .set('X-CSRF-Token', 'c'.repeat(64));
      expect(mismatchedCsrf.status).toBe(403);
      expect(mismatchedCsrf.body.error.code).toBe('CSRF_TOKEN_INVALID');
    });
  });

  describe('Login Abuse Throttling', () => {
    it('throttles repeated failed login attempts with 429 LOGIN_THROTTLED and Retry-After', async () => {
      const selectNotFound = jest.fn().mockResolvedValue(null);
      jest.spyOn(User, 'findOne').mockReturnValue({ select: selectNotFound });

      for (let i = 0; i < 5; i += 1) {
        const res = await request(app)
          .post('/api/auth/login')
          .set('Cookie', [CSRF_COOKIE])
          .set('X-CSRF-Token', CSRF_VALUE)
          .send({ email: 'throttle@example.com', password: 'WrongPassword#1' });
        expect(res.status).toBe(401);
      }

      const blockedRes = await request(app)
        .post('/api/auth/login')
        .set('Cookie', [CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({ email: 'throttle@example.com', password: 'WrongPassword#1' });

      expect(blockedRes.status).toBe(429);
      expect(blockedRes.body.error.code).toBe('LOGIN_THROTTLED');
      expect(blockedRes.headers['retry-after']).toBeDefined();
    });
  });

  describe('Session Revocation & Cache Headers', () => {
    it('revokes sessions on logout by incrementing tokenVersion and rejects old tokens', async () => {
      const userId = new mongoose.Types.ObjectId('65f000000000000000000099');
      const token = signAuthToken({ _id: userId, role: 'student', tokenVersion: 0 });

      const updateSpy = jest
        .spyOn(User, 'findByIdAndUpdate')
        .mockResolvedValue({ _id: userId, tokenVersion: 1 });

      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', [`${env.cookieName}=${token}`, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);

      expect(logoutRes.status).toBe(200);
      expect(updateSpy).toHaveBeenCalledWith(String(userId), {
        $inc: { tokenVersion: 1 },
      });

      jest.spyOn(User, 'findById').mockResolvedValue({
        _id: userId,
        name: 'Student',
        email: 'student@example.com',
        role: 'student',
        tokenVersion: 1,
        isActive: true,
      });

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`${env.cookieName}=${token}`]);

      expect(meRes.status).toBe(401);
      expect(meRes.body.error.code).toBe('UNAUTHORIZED');
      expect(meRes.headers['cache-control']).toContain('no-store');
      expect(meRes.headers['cache-control']).toContain('private');
      expect(meRes.headers['pragma']).toBe('no-cache');
    });
  });

  describe('Security Logger Redaction', () => {
    it('redacts passwords, hashes, tokens, cookies, and authorization headers', () => {
      const redacted = redactSensitiveFields({
        event: 'AUTH_LOGIN_FAILURE',
        password: 'MySecretPassword#1',
        confirmPassword: 'MySecretPassword#1',
        passwordHash: '$2b$12$hash',
        token: 'jwt-token',
        cookie: 'auth_token=abc',
        authorization: 'Bearer xyz',
        nested: { jwt: 'inner', safe: 'ok' },
      });

      expect(redacted.password).toBe('[REDACTED]');
      expect(redacted.confirmPassword).toBe('[REDACTED]');
      expect(redacted.passwordHash).toBe('[REDACTED]');
      expect(redacted.token).toBe('[REDACTED]');
      expect(redacted.cookie).toBe('[REDACTED]');
      expect(redacted.authorization).toBe('[REDACTED]');
      expect(redacted.nested.jwt).toBe('[REDACTED]');
      expect(redacted.nested.safe).toBe('ok');
    });
  });
});
