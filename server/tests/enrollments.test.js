import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import env from '../config/env.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import User from '../models/User.js';
import { SAFE_ENROLLMENT_COURSE_FIELDS } from '../services/enrollmentService.js';
import { signAuthToken } from '../utils/token.js';

const CSRF_VALUE = 'e'.repeat(64);
const CSRF_COOKIE = `${env.csrfCookieName}=${CSRF_VALUE}`;

const makeId = (hexTail) =>
  new mongoose.Types.ObjectId(`65f0000000000000000000${hexTail}`);

const mockAuthUser = (role = 'student', idTail = '01') => {
  const userId = makeId(idTail);
  const token = signAuthToken({ _id: userId, role, tokenVersion: 0 });
  jest.spyOn(User, 'findById').mockResolvedValue({
    _id: userId,
    name: `${role} user`,
    email: `${role}${idTail}@example.com`,
    role,
    tokenVersion: 0,
    isActive: true,
    createdAt: new Date(),
  });
  return { userId: String(userId), cookie: `${env.cookieName}=${token}` };
};

const buildEnrollmentFindChain = (resolvedValue) => {
  const chain = {
    populate: jest.fn(() => chain),
    sort: jest.fn(() => chain),
    skip: jest.fn(() => chain),
    limit: jest.fn().mockResolvedValue(resolvedValue),
  };
  return chain;
};

describe('Enrollment API (/api/enrollments)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Enrollment creation (POST /api/enrollments)', () => {
    it('allows an authenticated student with valid CSRF to enroll in a published course', async () => {
      const { userId, cookie } = mockAuthUser('student', '11');
      const courseId = String(makeId('21'));
      const enrollmentId = makeId('31');

      jest.spyOn(Course, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: courseId,
          isPublished: true,
        }),
      });
      jest.spyOn(Enrollment, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue(null),
      });

      const createdRecord = {
        _id: enrollmentId,
        student: userId,
        course: courseId,
        status: 'active',
        progressPercentage: 0,
        populate: jest.fn().mockResolvedValue(true),
      };
      const createSpy = jest
        .spyOn(Enrollment, 'create')
        .mockResolvedValue(createdRecord);

      const response = await request(app)
        .post('/api/enrollments')
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({ courseId });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.enrollment._id).toBe(String(enrollmentId));
      expect(createSpy).toHaveBeenCalledWith({
        student: userId,
        course: courseId,
      });
      expect(createdRecord.populate).toHaveBeenCalledWith({
        path: 'course',
        select: SAFE_ENROLLMENT_COURSE_FIELDS,
      });
    });

    it('rejects unexpected/protected request fields so client cannot override student identity or status', async () => {
      const { cookie } = mockAuthUser('student', '11');
      const courseId = String(makeId('21'));
      const otherStudentId = String(makeId('99'));
      const createSpy = jest.spyOn(Enrollment, 'create');

      const response = await request(app)
        .post('/api/enrollments')
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({
          courseId,
          student: otherStudentId,
          status: 'completed',
          progressPercentage: 100,
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('rejects missing or malformed courseId with 400 VALIDATION_ERROR', async () => {
      const { cookie } = mockAuthUser('student', '11');

      const missingRes = await request(app)
        .post('/api/enrollments')
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({});
      expect(missingRes.status).toBe(400);
      expect(missingRes.body.error.code).toBe('VALIDATION_ERROR');

      const badIdRes = await request(app)
        .post('/api/enrollments')
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({ courseId: 'not-an-object-id' });
      expect(badIdRes.status).toBe(400);
      expect(badIdRes.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects nonexistent or unpublished courses with 404 COURSE_NOT_FOUND', async () => {
      const { cookie } = mockAuthUser('student', '11');
      const courseId = String(makeId('22'));

      jest
        .spyOn(Course, 'findById')
        .mockReturnValueOnce({ select: jest.fn().mockResolvedValue(null) })
        .mockReturnValueOnce({
          select: jest.fn().mockResolvedValue({ _id: courseId, isPublished: false }),
        });

      const missingRes = await request(app)
        .post('/api/enrollments')
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({ courseId });
      expect(missingRes.status).toBe(404);
      expect(missingRes.body.error.code).toBe('COURSE_NOT_FOUND');

      const unpubRes = await request(app)
        .post('/api/enrollments')
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({ courseId });
      expect(unpubRes.status).toBe(404);
      expect(unpubRes.body.error.code).toBe('COURSE_NOT_FOUND');
    });

    it('rejects duplicate enrollment (application check) with 409 ALREADY_ENROLLED', async () => {
      const { cookie } = mockAuthUser('student', '11');
      const courseId = String(makeId('21'));

      jest.spyOn(Course, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: courseId, isPublished: true }),
      });
      jest.spyOn(Enrollment, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: makeId('31') }),
      });

      const response = await request(app)
        .post('/api/enrollments')
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({ courseId });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('ALREADY_ENROLLED');
    });

    it('translates MongoDB 11000 duplicate-key errors and handles concurrent duplicate requests safely', async () => {
      const { userId, cookie } = mockAuthUser('student', '11');
      const courseId = String(makeId('21'));

      jest.spyOn(Course, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: courseId, isPublished: true }),
      });
      jest.spyOn(Enrollment, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue(null),
      });

      const dupError = Object.assign(new Error('E11000 duplicate key error'), {
        code: 11000,
      });

      jest
        .spyOn(Enrollment, 'create')
        .mockResolvedValueOnce({
          _id: makeId('32'),
          student: userId,
          course: courseId,
          status: 'active',
          progressPercentage: 0,
          populate: jest.fn().mockResolvedValue(true),
        })
        .mockRejectedValueOnce(dupError);

      const [res1, res2] = await Promise.all([
        request(app)
          .post('/api/enrollments')
          .set('Cookie', [cookie, CSRF_COOKIE])
          .set('X-CSRF-Token', CSRF_VALUE)
          .send({ courseId }),
        request(app)
          .post('/api/enrollments')
          .set('Cookie', [cookie, CSRF_COOKIE])
          .set('X-CSRF-Token', CSRF_VALUE)
          .send({ courseId }),
      ]);

      const statuses = [res1.status, res2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);
      const conflictRes = res1.status === 409 ? res1 : res2;
      expect(conflictRes.body.error.code).toBe('ALREADY_ENROLLED');
    });
  });

  describe('Enrollment retrieval (GET /api/enrollments & GET /api/enrollments/:id)', () => {
    it('lists only the authenticated student enrollments with safe course fields and pagination', async () => {
      const { userId, cookie } = mockAuthUser('student', '11');
      const sampleEnrollments = [
        {
          _id: makeId('41'),
          student: userId,
          status: 'active',
          progressPercentage: 0,
          course: { _id: makeId('21'), title: 'MERN Engineering', isPublished: true },
        },
      ];

      const chain = buildEnrollmentFindChain(sampleEnrollments);
      const findSpy = jest.spyOn(Enrollment, 'find').mockReturnValue(chain);
      jest.spyOn(Enrollment, 'countDocuments').mockResolvedValue(13);

      const response = await request(app)
        .get('/api/enrollments?status=active&page=2&limit=5')
        .set('Cookie', [cookie]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.enrollments).toHaveLength(1);
      expect(response.body.data.pagination).toEqual({
        page: 2,
        limit: 5,
        totalItems: 13,
        totalPages: 3,
        hasNextPage: true,
        hasPrevPage: true,
      });

      expect(findSpy).toHaveBeenCalledWith({ student: userId, status: 'active' });
      expect(chain.populate).toHaveBeenCalledWith({
        path: 'course',
        select: SAFE_ENROLLMENT_COURSE_FIELDS,
      });
      expect(SAFE_ENROLLMENT_COURSE_FIELDS).not.toContain('lessons');
      expect(chain.skip).toHaveBeenCalledWith(5);
      expect(chain.limit).toHaveBeenCalledWith(5);
    });

    it('handles an empty enrollment list cleanly', async () => {
      const { cookie } = mockAuthUser('student', '11');
      jest
        .spyOn(Enrollment, 'find')
        .mockReturnValue(buildEnrollmentFindChain([]));
      jest.spyOn(Enrollment, 'countDocuments').mockResolvedValue(0);

      const response = await request(app)
        .get('/api/enrollments')
        .set('Cookie', [cookie]);

      expect(response.status).toBe(200);
      expect(response.body.data.enrollments).toEqual([]);
      expect(response.body.data.pagination).toEqual({
        page: 1,
        limit: 12,
        totalItems: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      });
    });

    it('retrieves an individual enrollment owned by the student and hides others/nonexistent with 404', async () => {
      const { userId, cookie } = mockAuthUser('student', '11');
      const enrollmentId = String(makeId('41'));
      const otherEnrollmentId = String(makeId('42'));

      const findOneSpy = jest
        .spyOn(Enrollment, 'findOne')
        .mockReturnValueOnce({
          populate: jest.fn().mockResolvedValue({
            _id: enrollmentId,
            student: userId,
            status: 'active',
            progressPercentage: 0,
            course: { _id: makeId('21'), title: 'MERN Engineering', isPublished: true },
          }),
        })
        .mockReturnValueOnce({
          populate: jest.fn().mockResolvedValue(null),
        });

      const okRes = await request(app)
        .get(`/api/enrollments/${enrollmentId}`)
        .set('Cookie', [cookie]);

      expect(okRes.status).toBe(200);
      expect(okRes.body.data.enrollment._id).toBe(enrollmentId);
      expect(findOneSpy).toHaveBeenNthCalledWith(1, {
        _id: enrollmentId,
        student: userId,
      });

      const hiddenRes = await request(app)
        .get(`/api/enrollments/${otherEnrollmentId}`)
        .set('Cookie', [cookie]);

      expect(hiddenRes.status).toBe(404);
      expect(hiddenRes.body.error.code).toBe('ENROLLMENT_NOT_FOUND');
      expect(findOneSpy).toHaveBeenNthCalledWith(2, {
        _id: otherEnrollmentId,
        student: userId,
      });
    });

    it('rejects malformed enrollment ID and invalid list query params with 400 VALIDATION_ERROR', async () => {
      const { cookie } = mockAuthUser('student', '11');

      const badIdRes = await request(app)
        .get('/api/enrollments/invalid-id')
        .set('Cookie', [cookie]);
      expect(badIdRes.status).toBe(400);
      expect(badIdRes.body.error.code).toBe('VALIDATION_ERROR');

      const badQueryRes = await request(app)
        .get('/api/enrollments?status=unknown&page=0&limit=99')
        .set('Cookie', [cookie]);
      expect(badQueryRes.status).toBe(400);
      expect(badQueryRes.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Authorization and CSRF protection', () => {
    it('denies guest access (401) across all enrollment endpoints', async () => {
      const enrollmentId = String(makeId('41'));
      const courseId = String(makeId('21'));

      const postRes = await request(app)
        .post('/api/enrollments')
        .set('Cookie', [CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({ courseId });
      expect(postRes.status).toBe(401);

      const listRes = await request(app).get('/api/enrollments');
      expect(listRes.status).toBe(401);

      const getRes = await request(app).get(`/api/enrollments/${enrollmentId}`);
      expect(getRes.status).toBe(401);
    });

    it('denies instructor and admin roles (403 FORBIDDEN) on student-only enrollment endpoints', async () => {
      const enrollmentId = String(makeId('41'));
      const courseId = String(makeId('21'));

      for (const role of ['instructor', 'admin']) {
        const { cookie } = mockAuthUser(role, role === 'instructor' ? '51' : '52');

        const postRes = await request(app)
          .post('/api/enrollments')
          .set('Cookie', [cookie, CSRF_COOKIE])
          .set('X-CSRF-Token', CSRF_VALUE)
          .send({ courseId });
        expect(postRes.status).toBe(403);
        expect(postRes.body.error.code).toBe('FORBIDDEN');

        const listRes = await request(app)
          .get('/api/enrollments')
          .set('Cookie', [cookie]);
        expect(listRes.status).toBe(403);

        const getRes = await request(app)
          .get(`/api/enrollments/${enrollmentId}`)
          .set('Cookie', [cookie]);
        expect(getRes.status).toBe(403);

        jest.restoreAllMocks();
      }
    });

    it('blocks POST /api/enrollments when CSRF token is missing or mismatched', async () => {
      const { cookie } = mockAuthUser('student', '11');
      const courseId = String(makeId('21'));

      const missingCsrf = await request(app)
        .post('/api/enrollments')
        .set('Cookie', [cookie])
        .send({ courseId });
      expect(missingCsrf.status).toBe(403);
      expect(missingCsrf.body.error.code).toBe('CSRF_TOKEN_INVALID');

      const badCsrf = await request(app)
        .post('/api/enrollments')
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', 'x'.repeat(64))
        .send({ courseId });
      expect(badCsrf.status).toBe(403);
      expect(badCsrf.body.error.code).toBe('CSRF_TOKEN_INVALID');
    });
  });

  describe('Schema integrity and defaults', () => {
    it('preserves unique compound index and default status/progress values', () => {
      const indexes = Enrollment.schema.indexes();
      const uniqueStudentCourse = indexes.find(
        ([fields, opts]) =>
          fields.student === 1 && fields.course === 1 && opts?.unique === true
      );
      expect(uniqueStudentCourse).toBeTruthy();

      const doc = new Enrollment({
        student: makeId('11'),
        course: makeId('21'),
      });
      expect(doc.status).toBe('active');
      expect(doc.progressPercentage).toBe(0);
      expect(doc.completedAt).toBeNull();
    });
  });
});
