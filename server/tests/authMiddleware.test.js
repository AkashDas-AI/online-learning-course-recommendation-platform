import { jest } from '@jest/globals';
import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import env from '../config/env.js';
import { authorize, protect } from '../middleware/authMiddleware.js';
import errorHandler from '../middleware/errorHandler.js';
import User from '../models/User.js';
import { signAuthToken } from '../utils/token.js';

const buildProtectedTestApp = () => {
  const testApp = express();
  testApp.use(express.json());
  testApp.use(cookieParser());

  testApp.get('/student-only', protect, authorize('student'), (req, res) => {
    res.status(200).json({ success: true, role: req.user.role });
  });

  testApp.get(
    '/instructor-only',
    protect,
    authorize('instructor'),
    (req, res) => {
      res.status(200).json({ success: true, role: req.user.role });
    }
  );

  testApp.get('/admin-only', protect, authorize('admin'), (req, res) => {
    res.status(200).json({ success: true, role: req.user.role });
  });

  testApp.get(
    '/staff-only',
    protect,
    authorize('instructor', 'admin'),
    (req, res) => {
      res.status(200).json({ success: true, role: req.user.role });
    }
  );

  testApp.post(
    '/escalation-check',
    protect,
    authorize('admin'),
    (req, res) => {
      res.status(200).json({ success: true, role: req.user.role });
    }
  );

  testApp.get('/missing-protect', authorize('student'), (_req, res) => {
    res.status(200).json({ success: true });
  });

  testApp.use(errorHandler);
  return testApp;
};

describe('Authentication Middleware (protect), /api/auth/me, and RBAC (authorize)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('GET /api/auth/me & protect middleware', () => {
    it('rejects requests with missing auth cookie/token with 401 UNAUTHORIZED', async () => {
      const response = await request(app).get('/api/auth/me');

      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        success: false,
        message: 'Authentication required.',
        error: {
          code: 'UNAUTHORIZED',
        },
      });
    });

    it('rejects malformed JWT tokens with 401 UNAUTHORIZED', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`${env.cookieName}=not-a-valid-jwt`]);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects JWT tokens signed with an invalid secret', async () => {
      const forgedToken = jwt.sign(
        { sub: new mongoose.Types.ObjectId().toString(), role: 'student' },
        'wrong-secret-key-for-testing-only-32chars',
        { algorithm: 'HS256', expiresIn: '1h' }
      );

      const response = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`${env.cookieName}=${forgedToken}`]);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects expired JWT tokens', async () => {
      const expiredToken = jwt.sign(
        { sub: new mongoose.Types.ObjectId().toString(), role: 'student' },
        env.jwtSecret,
        { algorithm: 'HS256', expiresIn: -10 }
      );

      const response = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`${env.cookieName}=${expiredToken}`]);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects JWT tokens with invalid subject or role claims', async () => {
      const badSubToken = jwt.sign(
        { sub: 'not-an-object-id', role: 'student' },
        env.jwtSecret,
        { algorithm: 'HS256', expiresIn: '1h' }
      );
      const badRoleToken = jwt.sign(
        { sub: new mongoose.Types.ObjectId().toString(), role: 'superuser' },
        env.jwtSecret,
        { algorithm: 'HS256', expiresIn: '1h' }
      );

      const res1 = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`${env.cookieName}=${badSubToken}`]);
      const res2 = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`${env.cookieName}=${badRoleToken}`]);

      expect(res1.status).toBe(401);
      expect(res2.status).toBe(401);
    });

    it('rejects deleted accounts (User.findById returns null)', async () => {
      const token = signAuthToken({
        _id: new mongoose.Types.ObjectId(),
        role: 'student',
      });
      jest.spyOn(User, 'findById').mockResolvedValue(null);

      const response = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`${env.cookieName}=${token}`]);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects inactive accounts (isActive: false)', async () => {
      const userId = new mongoose.Types.ObjectId();
      const token = signAuthToken({ _id: userId, role: 'student' });
      jest.spyOn(User, 'findById').mockResolvedValue({
        _id: userId,
        role: 'student',
        isActive: false,
      });

      const response = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`${env.cookieName}=${token}`]);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns safe user profile reflecting current DB role (not stale JWT role) and excludes passwordHash', async () => {
      const userId = new mongoose.Types.ObjectId('65f000000000000000000010');
      const tokenWithOldRole = signAuthToken({ _id: userId, role: 'student' });

      jest.spyOn(User, 'findById').mockResolvedValue({
        _id: userId,
        name: 'Akash Das',
        email: 'akash@example.com',
        passwordHash: '$2b$10$shouldneverappear',
        role: 'instructor',
        skillLevel: 'Advanced',
        interests: ['MERN'],
        isActive: true,
        createdAt: new Date('2026-12-17T00:00:00.000Z'),
      });

      const response = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`${env.cookieName}=${tokenWithOldRole}`]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Authenticated user retrieved.');
      expect(response.body.data.user).toMatchObject({
        id: '65f000000000000000000010',
        name: 'Akash Das',
        email: 'akash@example.com',
        role: 'instructor',
        skillLevel: 'Advanced',
      });
      expect(response.body.data.user.passwordHash).toBeUndefined();
    });

    it('also accepts valid Authorization Bearer token when cookie is absent', async () => {
      const userId = new mongoose.Types.ObjectId('65f000000000000000000011');
      const token = signAuthToken({ _id: userId, role: 'student' });

      jest.spyOn(User, 'findById').mockResolvedValue({
        _id: userId,
        name: 'Bearer User',
        email: 'bearer@example.com',
        role: 'student',
        skillLevel: 'Beginner',
        interests: [],
        isActive: true,
        createdAt: new Date('2026-12-17T00:00:00.000Z'),
      });

      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.data.user.email).toBe('bearer@example.com');
    });
  });

  describe('authorize RBAC middleware', () => {
    const testApp = buildProtectedTestApp();

    const mockUserWithRole = (role) => {
      const userId = new mongoose.Types.ObjectId();
      const token = signAuthToken({ _id: userId, role });
      jest.spyOn(User, 'findById').mockResolvedValue({
        _id: userId,
        name: `${role} user`,
        email: `${role}@example.com`,
        role,
        skillLevel: 'Beginner',
        interests: [],
        isActive: true,
        createdAt: new Date(),
      });
      return token;
    };

    it('throws on invalid authorize middleware configuration', () => {
      expect(() => authorize()).toThrow(
        'authorize middleware requires at least one permitted role.'
      );
      expect(() => authorize('superuser')).toThrow(
        'Invalid role "superuser" passed to authorize middleware.'
      );
    });

    it('rejects unauthenticated access before role checking with 401', async () => {
      const response = await request(testApp).get('/missing-protect');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('permits student on student-only route and denies instructor/admin routes with 403', async () => {
      const token = mockUserWithRole('student');

      const allowed = await request(testApp)
        .get('/student-only')
        .set('Cookie', [`${env.cookieName}=${token}`]);
      const deniedInstructor = await request(testApp)
        .get('/instructor-only')
        .set('Cookie', [`${env.cookieName}=${token}`]);
      const deniedAdmin = await request(testApp)
        .get('/admin-only')
        .set('Cookie', [`${env.cookieName}=${token}`]);

      expect(allowed.status).toBe(200);
      expect(deniedInstructor.status).toBe(403);
      expect(deniedInstructor.body.error.code).toBe('FORBIDDEN');
      expect(deniedAdmin.status).toBe(403);
      expect(deniedAdmin.body.error.code).toBe('FORBIDDEN');
    });

    it('permits instructor on instructor/staff routes and denies admin-only route', async () => {
      const token = mockUserWithRole('instructor');

      const allowed = await request(testApp)
        .get('/instructor-only')
        .set('Cookie', [`${env.cookieName}=${token}`]);
      const allowedMulti = await request(testApp)
        .get('/staff-only')
        .set('Cookie', [`${env.cookieName}=${token}`]);
      const deniedAdmin = await request(testApp)
        .get('/admin-only')
        .set('Cookie', [`${env.cookieName}=${token}`]);

      expect(allowed.status).toBe(200);
      expect(allowedMulti.status).toBe(200);
      expect(deniedAdmin.status).toBe(403);
    });

    it('permits admin on admin-only and multi-role routes', async () => {
      const token = mockUserWithRole('admin');

      const adminRes = await request(testApp)
        .get('/admin-only')
        .set('Cookie', [`${env.cookieName}=${token}`]);
      const staffRes = await request(testApp)
        .get('/staff-only')
        .set('Cookie', [`${env.cookieName}=${token}`]);

      expect(adminRes.status).toBe(200);
      expect(staffRes.status).toBe(200);
    });

    it('ignores request-body or header role escalation attempts', async () => {
      const token = mockUserWithRole('student');

      const response = await request(testApp)
        .post('/escalation-check')
        .set('Cookie', [`${env.cookieName}=${token}`])
        .set('x-role', 'admin')
        .send({ role: 'admin' });

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });
  });
});
