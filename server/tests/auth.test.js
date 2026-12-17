import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import User from '../models/User.js';
import { comparePassword, hashPassword } from '../utils/password.js';
import { verifyAuthToken } from '../utils/token.js';

const extractCookieValue = (setCookieHeaders, cookieName) => {
  const header = (setCookieHeaders || []).find((c) =>
    c.startsWith(`${cookieName}=`)
  );
  if (!header) return null;
  const match = header.match(new RegExp(`^${cookieName}=([^;]+)`));
  return match ? match[1] : null;
};

describe('Authentication Backend Foundation (/api/auth)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('POST /api/auth/register', () => {
    it('registers a student, hashes password, ignores role escalation, and sets HttpOnly JWT cookie', async () => {
      jest.spyOn(User, 'findOne').mockResolvedValue(null);
      const createSpy = jest
        .spyOn(User, 'create')
        .mockImplementation(async (data) => ({
          _id: new mongoose.Types.ObjectId('65f000000000000000000001'),
          ...data,
          skillLevel: data.skillLevel || 'Beginner',
          interests: data.interests || [],
          isActive: true,
          createdAt: new Date('2026-12-17T00:00:00.000Z'),
        }));

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Akash Das',
          email: 'AKASH@Example.com',
          password: 'Password123',
          role: 'admin',
          skillLevel: 'Intermediate',
          interests: ['MERN', 'AI'],
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Registration successful.');
      expect(response.body.data.user).toMatchObject({
        id: '65f000000000000000000001',
        name: 'Akash Das',
        email: 'akash@example.com',
        role: 'student',
        skillLevel: 'Intermediate',
        interests: ['MERN', 'AI'],
      });
      expect(response.body.data.user.passwordHash).toBeUndefined();
      expect(response.body.data.user.password).toBeUndefined();

      expect(createSpy).toHaveBeenCalledTimes(1);
      const createdPayload = createSpy.mock.calls[0][0];
      expect(createdPayload.role).toBe('student');
      expect(createdPayload.password).toBeUndefined();
      expect(createdPayload.passwordHash).not.toBe('Password123');
      await expect(
        comparePassword('Password123', createdPayload.passwordHash)
      ).resolves.toBe(true);

      const setCookie = response.headers['set-cookie'];
      expect(setCookie).toBeDefined();
      expect(setCookie[0]).toContain('HttpOnly');
      expect(setCookie[0]).toContain('SameSite=Lax');
      expect(setCookie[0]).toContain('Path=/');

      const token = extractCookieValue(setCookie, 'auth_token');
      const claims = verifyAuthToken(token);
      expect(claims.sub).toBe('65f000000000000000000001');
      expect(claims.role).toBe('student');
      expect(claims.exp).toBeGreaterThan(claims.iat);
    });

    it('rejects missing or weak registration fields with 400 VALIDATION_ERROR', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'A',
          email: 'invalid-email',
          password: 'weak',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(Array.isArray(response.body.error.details)).toBe(true);
      expect(response.body.error.details.length).toBeGreaterThanOrEqual(3);
    });

    it('rejects duplicate email registration with 409 EMAIL_ALREADY_EXISTS', async () => {
      jest
        .spyOn(User, 'findOne')
        .mockResolvedValue({ _id: new mongoose.Types.ObjectId() });

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Akash Das',
          email: 'akash@example.com',
          password: 'Password123',
        });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({
        success: false,
        message: 'An account with this email already exists.',
        error: {
          code: 'EMAIL_ALREADY_EXISTS',
        },
      });
    });
  });

  describe('POST /api/auth/login', () => {
    it('authenticates valid credentials, sets HttpOnly cookie, and returns safe user', async () => {
      const passwordHash = await hashPassword('Password123');
      const mockUser = {
        _id: new mongoose.Types.ObjectId('65f000000000000000000002'),
        name: 'Akash Das',
        email: 'akash@example.com',
        passwordHash,
        role: 'student',
        skillLevel: 'Beginner',
        interests: [],
        isActive: true,
        createdAt: new Date('2026-12-17T00:00:00.000Z'),
      };

      const selectMock = jest.fn().mockResolvedValue(mockUser);
      jest.spyOn(User, 'findOne').mockReturnValue({ select: selectMock });

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'AKASH@Example.com',
          password: 'Password123',
        });

      expect(response.status).toBe(200);
      expect(selectMock).toHaveBeenCalledWith('+passwordHash');
      expect(response.body.success).toBe(true);
      expect(response.body.data.user.email).toBe('akash@example.com');
      expect(response.body.data.user.passwordHash).toBeUndefined();

      const token = extractCookieValue(response.headers['set-cookie'], 'auth_token');
      const claims = verifyAuthToken(token);
      expect(claims.sub).toBe('65f000000000000000000002');
      expect(claims.role).toBe('student');
    });

    it('returns identical generic 401 INVALID_CREDENTIALS for unknown email and wrong password', async () => {
      const selectNotFound = jest.fn().mockResolvedValue(null);
      jest.spyOn(User, 'findOne').mockReturnValueOnce({ select: selectNotFound });

      const unknownRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'Password123' });

      const passwordHash = await hashPassword('Password123');
      const selectFound = jest.fn().mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
        email: 'akash@example.com',
        passwordHash,
        isActive: true,
      });
      jest.spyOn(User, 'findOne').mockReturnValueOnce({ select: selectFound });

      const wrongPassRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'akash@example.com', password: 'WrongPassword1' });

      expect(unknownRes.status).toBe(401);
      expect(wrongPassRes.status).toBe(401);
      expect(unknownRes.body).toEqual(wrongPassRes.body);
      expect(unknownRes.body).toEqual({
        success: false,
        message: 'Invalid email or password.',
        error: {
          code: 'INVALID_CREDENTIALS',
        },
      });
    });

    it('handles validation failures and unexpected server errors consistently', async () => {
      const invalidRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'bad-email', password: '' });

      expect(invalidRes.status).toBe(400);
      expect(invalidRes.body.error.code).toBe('VALIDATION_ERROR');

      const selectError = jest
        .fn()
        .mockRejectedValue(new Error('Database timeout'));
      jest.spyOn(User, 'findOne').mockReturnValueOnce({ select: selectError });

      const serverErrRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'akash@example.com', password: 'Password123' });

      expect(serverErrRes.status).toBe(500);
      expect(serverErrRes.body.success).toBe(false);
      expect(serverErrRes.body.error.code).toBe('INTERNAL_SERVER_ERROR');
    });
  });

  describe('POST /api/auth/logout', () => {
    it('clears the authentication cookie with matching attributes', async () => {
      const response = await request(app).post('/api/auth/logout');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        success: true,
        message: 'Logout successful.',
        data: null,
      });

      const setCookie = response.headers['set-cookie'];
      expect(setCookie).toBeDefined();
      expect(setCookie[0]).toContain('auth_token=;');
      expect(setCookie[0]).toContain('HttpOnly');
      expect(setCookie[0]).toContain('SameSite=Lax');
      expect(setCookie[0]).toContain('Path=/');
    });
  });
});
