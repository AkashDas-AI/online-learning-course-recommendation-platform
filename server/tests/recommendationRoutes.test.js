import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import env from '../config/env.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import User from '../models/User.js';
import { signAuthToken } from '../utils/token.js';

const makeId = (hexTail) =>
  new mongoose.Types.ObjectId(`65f0000000000000000000${hexTail}`);

const mockAuthUser = (
  role = 'student',
  idTail = '01',
  profileOverrides = {}
) => {
  const userId = makeId(idTail);
  const token = signAuthToken({ _id: userId, role, tokenVersion: 0 });
  const authUserDoc = {
    _id: userId,
    name: `${role} user`,
    email: `${role}${idTail}@example.com`,
    role,
    tokenVersion: 0,
    isActive: true,
    skillLevel: 'Intermediate',
    interests: ['express'],
    preferredCategories: [],
    createdAt: new Date(),
    ...profileOverrides,
  };

  jest.spyOn(User, 'findById').mockImplementation((id) => {
    const queryResult =
      String(id) === String(userId) ? authUserDoc : null;
    // protect calls User.findById(sub) directly; service calls .select(...)
    return {
      ...queryResult,
      select: jest.fn().mockResolvedValue(queryResult),
    };
  });

  return { userId: String(userId), cookie: `${env.cookieName}=${token}` };
};

const buildCourseQueryChain = (resolvedValue) => {
  const chain = {
    select: jest.fn(() => chain),
    populate: jest.fn(() => chain),
  };
  chain.populate
    .mockReturnValueOnce(chain)
    .mockResolvedValueOnce(resolvedValue);
  return chain;
};

describe('Recommendation API (GET /api/recommendations)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Authentication and RBAC', () => {
    it('denies guest requests with 401 UNAUTHORIZED', async () => {
      const response = await request(app).get('/api/recommendations');
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('denies instructor and admin requests with 403 FORBIDDEN', async () => {
      for (const role of ['instructor', 'admin']) {
        const { cookie } = mockAuthUser(role, role === 'instructor' ? '51' : '52');
        const response = await request(app)
          .get('/api/recommendations')
          .set('Cookie', [cookie]);

        expect(response.status).toBe(403);
        expect(response.body.error.code).toBe('FORBIDDEN');
        jest.restoreAllMocks();
      }
    });

    it('rejects unexpected query parameters such as studentId or weights', async () => {
      const { cookie } = mockAuthUser('student', '11');

      const res1 = await request(app)
        .get(`/api/recommendations?studentId=${makeId('99')}`)
        .set('Cookie', [cookie]);
      expect(res1.status).toBe(400);
      expect(res1.body.error.code).toBe('VALIDATION_ERROR');

      const res2 = await request(app)
        .get('/api/recommendations?weights=custom')
        .set('Cookie', [cookie]);
      expect(res2.status).toBe(400);
      expect(res2.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Query Validation and Result Limits', () => {
    it('supports default limit (10), custom valid limit, and max limit (50)', async () => {
      const { cookie } = mockAuthUser('student', '11');

      jest.spyOn(Enrollment, 'find').mockReturnValue({
        select: jest.fn().mockResolvedValue([]),
      });
      jest
        .spyOn(Course, 'find')
        .mockImplementation(() => buildCourseQueryChain([]));

      const defaultRes = await request(app)
        .get('/api/recommendations')
        .set('Cookie', [cookie]);
      expect(defaultRes.status).toBe(200);
      expect(defaultRes.body.data.meta).toEqual({
        limit: 10,
        count: 0,
        totalEligible: 0,
      });

      const customRes = await request(app)
        .get('/api/recommendations?limit=5')
        .set('Cookie', [cookie]);
      expect(customRes.status).toBe(200);
      expect(customRes.body.data.meta.limit).toBe(5);

      const maxRes = await request(app)
        .get('/api/recommendations?limit=50')
        .set('Cookie', [cookie]);
      expect(maxRes.status).toBe(200);
      expect(maxRes.body.data.meta.limit).toBe(50);
    });

    it('rejects zero, negative, non-integer, malformed, and oversized limit values with 400', async () => {
      const { cookie } = mockAuthUser('student', '11');

      for (const badLimit of ['0', '-1', '2.5', 'abc', '51', '1000']) {
        const res = await request(app)
          .get(`/api/recommendations?limit=${badLimit}`)
          .set('Cookie', [cookie]);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });
  });

  describe('Service Integration, Responses, and Error Handling', () => {
    it('returns personalized recommendations with breakdown, reasons, and no sensitive fields', async () => {
      const catId = makeId('10');
      const { userId, cookie } = mockAuthUser('student', '11', {
        skillLevel: 'Intermediate',
        interests: ['express'],
        preferredCategories: [catId],
      });

      const enrollmentFindSpy = jest
        .spyOn(Enrollment, 'find')
        .mockReturnValue({
          select: jest.fn().mockResolvedValue([]),
        });

      jest.spyOn(Course, 'find').mockReturnValue(
        buildCourseQueryChain([
          {
            _id: makeId('21'),
            title: 'Express REST Architecture',
            description: 'Build Express APIs.',
            category: { _id: catId, name: 'Backend', slug: 'backend' },
            instructor: {
              _id: makeId('31'),
              name: 'Ananya Sen',
              email: 'private@example.com',
            },
            level: 'Intermediate',
            tags: ['express'],
            durationHours: 12,
            totalLessons: 8,
            averageRating: 4.9,
            reviewCount: 40,
            isPublished: true,
            lessons: [{ title: 'Secret lesson array' }],
          },
        ])
      );

      const response = await request(app)
        .get('/api/recommendations?limit=5')
        .set('Cookie', [cookie]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(enrollmentFindSpy).toHaveBeenCalledWith({ student: userId });

      const item = response.body.data.recommendations[0];
      expect(item.score).toBe(100);
      expect(item.breakdown).toEqual({
        interestScore: 100,
        skillScore: 100,
        categoryScore: 100,
        tagScore: 100,
      });
      expect(item.reasons).toContain('Matches your interests');
      expect(item.isColdStart).toBe(false);
      expect(item.course.lessons).toBeUndefined();
      expect(item.course.instructor.email).toBeUndefined();
      expect(response.body.data.meta).toEqual({
        limit: 5,
        count: 1,
        totalEligible: 1,
      });
    });

    it('returns cold-start recommendations cleanly and forwards service errors to centralized handler', async () => {
      const { cookie } = mockAuthUser('student', '12', {
        skillLevel: undefined,
        interests: [],
        preferredCategories: [],
      });

      jest.spyOn(Enrollment, 'find').mockReturnValue({
        select: jest.fn().mockResolvedValue([]),
      });
      jest
        .spyOn(Course, 'find')
        .mockReturnValueOnce(
          buildCourseQueryChain([
            {
              _id: makeId('25'),
              title: 'Intro Course',
              level: 'Beginner',
              averageRating: 4.7,
              reviewCount: 15,
              isPublished: true,
            },
          ])
        )
        .mockImplementationOnce(() => {
          throw new Error('Database read failure');
        });

      const coldRes = await request(app)
        .get('/api/recommendations')
        .set('Cookie', [cookie]);

      expect(coldRes.status).toBe(200);
      expect(coldRes.body.data.recommendations[0].isColdStart).toBe(true);
      expect(coldRes.body.data.recommendations[0].score).toBe(0);

      const errRes = await request(app)
        .get('/api/recommendations')
        .set('Cookie', [cookie]);
      expect(errRes.status).toBe(500);
      expect(errRes.body.success).toBe(false);
      expect(errRes.body.error.code).toBe('INTERNAL_SERVER_ERROR');
    });
  });
});
