import { afterEach, describe, expect, it, jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../app.js';
import env, { parseDnsServers } from '../config/env.js';
import { createLoginAttemptTracker } from '../middleware/loginThrottle.js';
import Course from '../models/Course.js';
import User from '../models/User.js';

const STUDENT_ID = '65f000000000000000000011';
const INSTRUCTOR_ID = '65f000000000000000000022';
const COURSE_ID = '65f000000000000000000101';
const CATEGORY_ID = '65f000000000000000000201';

const makeJwt = (userId, role, tokenVersion = 0) =>
  jwt.sign({ sub: userId, role, tv: tokenVersion }, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: '1h',
  });

const issueCsrfPair = async () => {
  const res = await request(app).get('/api/auth/csrf');
  const token = res.body?.data?.csrfToken;
  const setCookies = res.headers['set-cookie'] || [];
  const csrfCookie = setCookies.find((c) => c.startsWith(`${env.csrfCookieName}=`));
  return { token, csrfCookie: csrfCookie.split(';')[0] };
};

describe('Phase 11 Task 3: Security Audit Regression Suite', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('JWT Algorithm Confusion & Logout CSRF Protection', () => {
    it('rejects unsigned (alg: none) JWT tokens with 401 UNAUTHORIZED', async () => {
      const header = Buffer.from(
        JSON.stringify({ alg: 'none', typ: 'JWT' })
      ).toString('base64url');
      const payload = Buffer.from(
        JSON.stringify({ sub: STUDENT_ID, role: 'student', tv: 0 })
      ).toString('base64url');
      const unsignedToken = `${header}.${payload}.`;

      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`${env.cookieName}=${unsignedToken}`]);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('enforces CSRF protection on POST /api/auth/logout while allowing safe GET routes without CSRF header', async () => {
      const { csrfCookie } = await issueCsrfPair();

      const logoutWithoutHeader = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', [csrfCookie]);
      expect(logoutWithoutHeader.status).toBe(403);
      expect(logoutWithoutHeader.body.error.code).toBe('CSRF_TOKEN_INVALID');

      const logoutMismatch = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', [csrfCookie])
        .set('X-CSRF-Token', 'mismatched-token-value');
      expect(logoutMismatch.status).toBe(403);
      expect(logoutMismatch.body.error.code).toBe('CSRF_TOKEN_INVALID');

      jest.spyOn(User, 'findById').mockResolvedValue({
        _id: STUDENT_ID,
        name: 'Student',
        email: 'student@example.com',
        role: 'student',
        isActive: true,
        tokenVersion: 0,
      });
      const token = makeJwt(STUDENT_ID, 'student');
      const safeGet = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`${env.cookieName}=${token}`]);
      expect(safeGet.status).toBe(200);
    });
  });

  describe('Protected Course Field Tampering Prevention', () => {
    it('ignores protected fields (instructor, isPublished, averageRating, reviewCount) on PATCH /api/courses/:id', async () => {
      const { token: csrfToken, csrfCookie } = await issueCsrfPair();
      const authToken = makeJwt(INSTRUCTOR_ID, 'instructor');

      jest.spyOn(User, 'findById').mockResolvedValue({
        _id: INSTRUCTOR_ID,
        name: 'Instructor A',
        email: 'inst-a@example.com',
        role: 'instructor',
        isActive: true,
        tokenVersion: 0,
      });

      const fakeCourseDoc = {
        _id: COURSE_ID,
        title: 'Original Title',
        description: 'Original course description long enough.',
        category: CATEGORY_ID,
        instructor: INSTRUCTOR_ID,
        level: 'Beginner',
        tags: ['node'],
        durationHours: 5,
        lessons: [],
        totalLessons: 0,
        isPublished: false,
        averageRating: 4.1,
        reviewCount: 7,
        save: jest.fn().mockResolvedValue(true),
        populate: jest.fn().mockImplementation(function populateSelf() {
          return Promise.resolve(this);
        }),
      };

      jest.spyOn(Course, 'findById').mockResolvedValue(fakeCourseDoc);

      const res = await request(app)
        .patch(`/api/courses/${COURSE_ID}`)
        .set('Cookie', [`${env.cookieName}=${authToken}`, csrfCookie])
        .set('X-CSRF-Token', csrfToken)
        .send({
          title: 'Updated Safe Title',
          instructor: STUDENT_ID,
          isPublished: true,
          averageRating: 5,
          reviewCount: 9999,
        });

      expect(res.status).toBe(200);
      expect(fakeCourseDoc.title).toBe('Updated Safe Title');
      expect(fakeCourseDoc.instructor).toBe(INSTRUCTOR_ID);
      expect(fakeCourseDoc.isPublished).toBe(false);
      expect(fakeCourseDoc.averageRating).toBe(4.1);
      expect(fakeCourseDoc.reviewCount).toBe(7);
    });
  });

  describe('NoSQL Operator Injection & Prototype-Like Input Resistance', () => {
    it('rejects MongoDB operator objects in login email/password with 400 VALIDATION_ERROR', async () => {
      const { token: csrfToken, csrfCookie } = await issueCsrfPair();
      const findOneSpy = jest.spyOn(User, 'findOne');

      const res = await request(app)
        .post('/api/auth/login')
        .set('Cookie', [csrfCookie])
        .set('X-CSRF-Token', csrfToken)
        .send({
          email: { $gt: '' },
          password: { $ne: '' },
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(findOneSpy).not.toHaveBeenCalled();
    });

    it('rejects MongoDB operator query objects on GET /api/courses with 400 VALIDATION_ERROR', async () => {
      const findSpy = jest.spyOn(Course, 'find');

      const res = await request(app).get(
        '/api/courses?search[$ne]=hack&level[$gt]='
      );

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(findSpy).not.toHaveBeenCalled();
    });
  });

  describe('Login Throttle Reset & Progressive Delay Safeguards', () => {
    it('clears account failure count on successful login while retaining IP tracking', async () => {
      const tracker = createLoginAttemptTracker({
        windowMs: 60_000,
        maxAttempts: 2,
        delayBaseMs: 0,
      });

      const req = {
        ip: '127.0.0.10',
        body: { email: 'Learner@Example.com' },
        get: () => 'jest-agent',
      };
      const res = { set: jest.fn(), locals: {} };
      const next = jest.fn();

      tracker.recordFailure(req);
      tracker.clearAccountFailures(req);

      // Account key cleared, only 1 IP failure remains (< maxAttempts 2)
      await tracker.middleware(req, res, next);
      expect(next).toHaveBeenCalledWith();
    });
  });

  describe('Error Handling Non-Disclosure & Environment Validation', () => {
    it('does not expose stack traces in error responses and validates DNS_SERVERS strictly', async () => {
      const res = await request(app).get('/api/courses/invalid-object-id');
      expect(res.status).toBe(400);
      expect(res.body.stack).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain('at ');

      expect(() => parseDnsServers('not-an-ip')).toThrow(
        /Invalid DNS_SERVERS entry/
      );
      expect(parseDnsServers('1.1.1.1, 8.8.8.8')).toEqual(['1.1.1.1', '8.8.8.8']);
    });
  });
});
