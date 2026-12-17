import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import env from '../config/env.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import Progress from '../models/Progress.js';
import User from '../models/User.js';
import { computeProgressMetrics } from '../services/progressService.js';
import { signAuthToken } from '../utils/token.js';

const CSRF_VALUE = 'p'.repeat(64);
const CSRF_COOKIE = `${env.csrfCookieName}=${CSRF_VALUE}`;

const makeId = (hexTail) =>
  new mongoose.Types.ObjectId(`66a0000000000000000000${hexTail}`);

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

const buildProgressFindChain = (resolvedValue) => {
  const chain = {
    populate: jest.fn(() => chain),
    sort: jest.fn(() => chain),
    skip: jest.fn(() => chain),
    limit: jest.fn().mockResolvedValue(resolvedValue),
  };
  return chain;
};

describe('Progress Tracking API (/api/progress)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('computeProgressMetrics unit safeguards', () => {
    it('calculates unique percentage, ignores foreign lessons, caps at 100, and handles zero-lesson courses', () => {
      const l1 = makeId('a1');
      const l2 = makeId('a2');
      const foreign = makeId('ff');
      const lessons = [{ _id: l1 }, { _id: l2 }];

      expect(computeProgressMetrics([l1, l1, foreign], lessons)).toEqual({
        validCompletedIds: [String(l1)],
        uniqueCompletedLessons: 1,
        totalLessonsSnapshot: 2,
        progressPercentage: 50,
      });

      expect(computeProgressMetrics([l1, l2], lessons)).toEqual({
        validCompletedIds: [String(l1), String(l2)],
        uniqueCompletedLessons: 2,
        totalLessonsSnapshot: 2,
        progressPercentage: 100,
      });

      expect(computeProgressMetrics([l1], [])).toEqual({
        validCompletedIds: [],
        uniqueCompletedLessons: 0,
        totalLessonsSnapshot: 0,
        progressPercentage: 0,
      });
    });
  });

  describe('Authentication, RBAC, and CSRF protection', () => {
    it('rejects guest requests with 401 UNAUTHORIZED across all progress endpoints', async () => {
      const courseId = String(makeId('21'));
      const lessonId = String(makeId('31'));

      const listRes = await request(app).get('/api/progress');
      expect(listRes.status).toBe(401);
      expect(listRes.body.error.code).toBe('UNAUTHORIZED');

      const detailRes = await request(app).get(`/api/progress/${courseId}`);
      expect(detailRes.status).toBe(401);
      expect(detailRes.body.error.code).toBe('UNAUTHORIZED');

      const completeRes = await request(app)
        .post(`/api/progress/${courseId}/lessons/${lessonId}/complete`)
        .set('Cookie', [CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);
      expect(completeRes.status).toBe(401);
      expect(completeRes.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects non-student roles (instructor, admin) with 403 FORBIDDEN', async () => {
      const courseId = String(makeId('21'));
      const lessonId = String(makeId('31'));

      for (const role of ['instructor', 'admin']) {
        const { cookie } = mockAuthUser(role, '09');

        const listRes = await request(app)
          .get('/api/progress')
          .set('Cookie', [cookie]);
        expect(listRes.status).toBe(403);
        expect(listRes.body.error.code).toBe('FORBIDDEN');

        const completeRes = await request(app)
          .post(`/api/progress/${courseId}/lessons/${lessonId}/complete`)
          .set('Cookie', [cookie, CSRF_COOKIE])
          .set('X-CSRF-Token', CSRF_VALUE);
        expect(completeRes.status).toBe(403);
        expect(completeRes.body.error.code).toBe('FORBIDDEN');

        jest.restoreAllMocks();
      }
    });

    it('blocks POST lesson completion when CSRF token is missing or mismatched', async () => {
      const { cookie } = mockAuthUser('student', '12');
      const courseId = String(makeId('21'));
      const lessonId = String(makeId('31'));

      const missingCsrf = await request(app)
        .post(`/api/progress/${courseId}/lessons/${lessonId}/complete`)
        .set('Cookie', [cookie]);
      expect(missingCsrf.status).toBe(403);

      const mismatchCsrf = await request(app)
        .post(`/api/progress/${courseId}/lessons/${lessonId}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', 'wrong-token');
      expect(mismatchCsrf.status).toBe(403);
    });
  });

  describe('Retrieving student progress (GET /api/progress & GET /api/progress/:courseId)', () => {
    it('allows a student to retrieve their own progress summaries filtered by req.user.id', async () => {
      const { userId, cookie } = mockAuthUser('student', '14');
      const record = {
        _id: makeId('41'),
        course: { _id: makeId('21'), title: 'MERN Engineering', slug: 'mern', totalLessons: 4 },
        enrollment: { _id: makeId('51'), status: 'active', progressPercentage: 25 },
        completedLessonIds: [makeId('31')],
        uniqueCompletedLessons: 1,
        totalLessonsSnapshot: 4,
        progressPercentage: 25,
        lastCompletedAt: new Date('2026-12-17T10:00:00.000Z'),
        updatedAt: new Date('2026-12-17T10:00:00.000Z'),
      };

      const findSpy = jest
        .spyOn(Progress, 'find')
        .mockReturnValue(buildProgressFindChain([record]));
      jest.spyOn(Progress, 'countDocuments').mockResolvedValue(1);

      const res = await request(app)
        .get('/api/progress?page=1&limit=10')
        .set('Cookie', [cookie]);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(findSpy).toHaveBeenCalledWith({ student: userId });
      expect(res.body.data.progress).toHaveLength(1);
      expect(res.body.data.progress[0].progressPercentage).toBe(25);
      expect(res.body.data.pagination.totalItems).toBe(1);
    });

    it('retrieves course progress for an enrolled student (including derived zero-progress state)', async () => {
      const { userId, cookie } = mockAuthUser('student', '15');
      const courseId = makeId('22');
      const l1 = makeId('31');
      const l2 = makeId('32');

      jest.spyOn(Course, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: courseId,
          title: 'React UI',
          slug: 'react-ui',
          level: 'Beginner',
          durationHours: 10,
          lessons: [{ _id: l1 }, { _id: l2 }],
          totalLessons: 2,
          isPublished: true,
        }),
      });
      jest.spyOn(Enrollment, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: makeId('52'),
          status: 'active',
          progressPercentage: 0,
          enrolledAt: new Date('2026-12-17T09:00:00.000Z'),
          completedAt: null,
          lastAccessedAt: new Date('2026-12-17T09:00:00.000Z'),
        }),
      });
      jest.spyOn(Progress, 'findOne').mockResolvedValue(null);

      const res = await request(app)
        .get(`/api/progress/${courseId}`)
        .set('Cookie', [cookie]);

      expect(res.status).toBe(200);
      expect(res.body.data.progress.student).toBe(userId);
      expect(res.body.data.progress.uniqueCompletedLessons).toBe(0);
      expect(res.body.data.progress.totalLessonsSnapshot).toBe(2);
      expect(res.body.data.progress.progressPercentage).toBe(0);
    });

    it('prevents retrieving another student progress when not enrolled in that course (404 ENROLLMENT_NOT_FOUND)', async () => {
      const { userId, cookie } = mockAuthUser('student', '16');
      const courseId = makeId('23');

      jest.spyOn(Course, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: courseId,
          title: 'Course',
          lessons: [{ _id: makeId('31') }],
        }),
      });
      const enrSpy = jest.spyOn(Enrollment, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue(null),
      });
      jest.spyOn(Progress, 'findOne').mockResolvedValue(null);

      const res = await request(app)
        .get(`/api/progress/${courseId}`)
        .set('Cookie', [cookie]);

      expect(enrSpy).toHaveBeenCalledWith({
        student: userId,
        course: String(courseId),
      });
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('ENROLLMENT_NOT_FOUND');
    });
  });

  describe('Completing lessons (POST /api/progress/:courseId/lessons/:lessonId/complete)', () => {
    it('rejects invalid courseId/lessonId params and unexpected request body fields with 400 VALIDATION_ERROR', async () => {
      const { cookie } = mockAuthUser('student', '17');
      const validCourse = String(makeId('24'));
      const validLesson = String(makeId('34'));

      const badIds = await request(app)
        .post('/api/progress/not-an-id/lessons/bad-lesson/complete')
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);
      expect(badIds.status).toBe(400);
      expect(badIds.body.error.code).toBe('VALIDATION_ERROR');

      const unexpectedBody = await request(app)
        .post(`/api/progress/${validCourse}/lessons/${validLesson}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({ studentId: 'spoofed', progressPercentage: 100 });
      expect(unexpectedBody.status).toBe(400);
      expect(unexpectedBody.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects missing course (404 COURSE_NOT_FOUND), missing enrollment (404 ENROLLMENT_NOT_FOUND), dropped enrollment (409), and foreign lesson (404 LESSON_NOT_FOUND)', async () => {
      const { cookie } = mockAuthUser('student', '18');
      const courseId = String(makeId('25'));
      const lessonId = String(makeId('35'));
      const otherLessonId = String(makeId('99'));

      // Missing course
      jest.spyOn(Course, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue(null),
      });
      jest.spyOn(Enrollment, 'findOne').mockResolvedValue(null);
      jest.spyOn(Progress, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue(null),
      });

      const missingCourse = await request(app)
        .post(`/api/progress/${courseId}/lessons/${lessonId}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);
      expect(missingCourse.status).toBe(404);
      expect(missingCourse.body.error.code).toBe('COURSE_NOT_FOUND');

      // Missing enrollment
      jest.spyOn(Course, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: courseId,
          lessons: [{ _id: lessonId }],
        }),
      });
      const missingEnr = await request(app)
        .post(`/api/progress/${courseId}/lessons/${lessonId}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);
      expect(missingEnr.status).toBe(404);
      expect(missingEnr.body.error.code).toBe('ENROLLMENT_NOT_FOUND');

      // Dropped enrollment
      jest.spyOn(Enrollment, 'findOne').mockResolvedValue({
        _id: makeId('55'),
        status: 'dropped',
      });
      const droppedEnr = await request(app)
        .post(`/api/progress/${courseId}/lessons/${lessonId}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);
      expect(droppedEnr.status).toBe(409);
      expect(droppedEnr.body.error.code).toBe('ENROLLMENT_DROPPED');

      // Foreign lesson belonging to another course
      jest.spyOn(Enrollment, 'findOne').mockResolvedValue({
        _id: makeId('55'),
        status: 'active',
      });
      const foreignLesson = await request(app)
        .post(`/api/progress/${courseId}/lessons/${otherLessonId}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);
      expect(foreignLesson.status).toBe(404);
      expect(foreignLesson.body.error.code).toBe('LESSON_NOT_FOUND');
    });

    it('marks a lesson complete, calculates percentage, and synchronizes enrollment progress', async () => {
      const { userId, cookie } = mockAuthUser('student', '19');
      const courseId = makeId('26');
      const enrollmentId = makeId('56');
      const progressId = makeId('46');
      const l1 = makeId('31');
      const l2 = makeId('32');

      jest.spyOn(Course, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: courseId,
          title: 'Course A',
          slug: 'course-a',
          level: 'Beginner',
          durationHours: 6,
          lessons: [{ _id: l1 }, { _id: l2 }],
          totalLessons: 2,
          isPublished: true,
        }),
      });
      jest.spyOn(Enrollment, 'findOne').mockResolvedValue({
        _id: enrollmentId,
        student: userId,
        course: courseId,
        status: 'active',
        progressPercentage: 0,
        enrolledAt: new Date(),
        completedAt: null,
      });
      jest.spyOn(Progress, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue(null),
      });
      jest
        .spyOn(Progress, 'findOneAndUpdate')
        .mockResolvedValueOnce({
          _id: progressId,
          completedLessonIds: [l1],
        })
        .mockResolvedValueOnce({
          _id: progressId,
          completedLessonIds: [l1],
          uniqueCompletedLessons: 1,
          totalLessonsSnapshot: 2,
          progressPercentage: 50,
          lastCompletedAt: new Date(),
        });
      const enrUpdateSpy = jest
        .spyOn(Enrollment, 'findOneAndUpdate')
        .mockResolvedValue({
          _id: enrollmentId,
          status: 'active',
          progressPercentage: 50,
          enrolledAt: new Date(),
          completedAt: null,
          lastAccessedAt: new Date(),
        });

      const res = await request(app)
        .post(`/api/progress/${courseId}/lessons/${l1}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);

      expect(res.status).toBe(200);
      expect(res.body.data.alreadyCompleted).toBe(false);
      expect(res.body.data.progress.uniqueCompletedLessons).toBe(1);
      expect(res.body.data.progress.progressPercentage).toBe(50);
      expect(res.body.data.progress.enrollment.progressPercentage).toBe(50);
      expect(res.body.data.progress.enrollment.status).toBe('active');
      expect(enrUpdateSpy).toHaveBeenCalledWith(
        { _id: enrollmentId, student: userId, progressPercentage: { $lte: 50 } },
        expect.objectContaining({
          $set: expect.objectContaining({
            progressPercentage: 50,
            status: 'active',
          }),
        }),
        { new: true }
      );
    });

    it('treats duplicate lesson completion idempotently without increasing progress', async () => {
      const { userId, cookie } = mockAuthUser('student', '20');
      const courseId = makeId('27');
      const enrollmentId = makeId('57');
      const progressId = makeId('47');
      const l1 = makeId('31');
      const l2 = makeId('32');
      const firstCompletedAt = new Date('2026-12-17T08:00:00.000Z');

      jest.spyOn(Course, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: courseId,
          title: 'Course B',
          slug: 'course-b',
          level: 'Intermediate',
          durationHours: 8,
          lessons: [{ _id: l1 }, { _id: l2 }],
          totalLessons: 2,
          isPublished: true,
        }),
      });
      jest.spyOn(Enrollment, 'findOne').mockResolvedValue({
        _id: enrollmentId,
        student: userId,
        course: courseId,
        status: 'active',
        progressPercentage: 50,
        enrolledAt: new Date(),
        completedAt: null,
      });
      jest.spyOn(Progress, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          completedLessonIds: [l1],
          lastCompletedAt: firstCompletedAt,
        }),
      });
      jest
        .spyOn(Progress, 'findOneAndUpdate')
        .mockResolvedValueOnce({
          _id: progressId,
          completedLessonIds: [l1],
          lastCompletedAt: firstCompletedAt,
        })
        .mockResolvedValueOnce({
          _id: progressId,
          completedLessonIds: [l1],
          uniqueCompletedLessons: 1,
          totalLessonsSnapshot: 2,
          progressPercentage: 50,
          lastCompletedAt: firstCompletedAt,
        });
      jest.spyOn(Enrollment, 'findOneAndUpdate').mockResolvedValue({
        _id: enrollmentId,
        status: 'active',
        progressPercentage: 50,
        enrolledAt: new Date(),
        completedAt: null,
        lastAccessedAt: new Date(),
      });

      const res = await request(app)
        .post(`/api/progress/${courseId}/lessons/${l1}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);

      expect(res.status).toBe(200);
      expect(res.body.data.alreadyCompleted).toBe(true);
      expect(res.body.data.progress.uniqueCompletedLessons).toBe(1);
      expect(res.body.data.progress.progressPercentage).toBe(50);
    });

    it('marks enrollment completed with completedAt when all lessons are completed', async () => {
      const { userId, cookie } = mockAuthUser('student', '21');
      const courseId = makeId('28');
      const enrollmentId = makeId('58');
      const progressId = makeId('48');
      const l1 = makeId('31');
      const l2 = makeId('32');

      jest.spyOn(Course, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: courseId,
          title: 'Course C',
          slug: 'course-c',
          level: 'Advanced',
          durationHours: 12,
          lessons: [{ _id: l1 }, { _id: l2 }],
          totalLessons: 2,
          isPublished: true,
        }),
      });
      jest.spyOn(Enrollment, 'findOne').mockResolvedValue({
        _id: enrollmentId,
        student: userId,
        course: courseId,
        status: 'active',
        progressPercentage: 50,
        enrolledAt: new Date(),
        completedAt: null,
      });
      jest.spyOn(Progress, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          completedLessonIds: [l1],
          lastCompletedAt: new Date('2026-12-17T08:00:00.000Z'),
        }),
      });
      jest
        .spyOn(Progress, 'findOneAndUpdate')
        .mockResolvedValueOnce({
          _id: progressId,
          completedLessonIds: [l1, l2],
        })
        .mockResolvedValueOnce({
          _id: progressId,
          completedLessonIds: [l1, l2],
          uniqueCompletedLessons: 2,
          totalLessonsSnapshot: 2,
          progressPercentage: 100,
          lastCompletedAt: new Date(),
        });
      const enrUpdateSpy = jest
        .spyOn(Enrollment, 'findOneAndUpdate')
        .mockResolvedValue({
          _id: enrollmentId,
          status: 'completed',
          progressPercentage: 100,
          enrolledAt: new Date(),
          completedAt: new Date(),
          lastAccessedAt: new Date(),
        });

      const res = await request(app)
        .post(`/api/progress/${courseId}/lessons/${l2}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);

      expect(res.status).toBe(200);
      expect(res.body.data.progress.progressPercentage).toBe(100);
      expect(res.body.data.progress.enrollment.status).toBe('completed');
      expect(res.body.data.progress.enrollment.completedAt).toBeTruthy();
      expect(enrUpdateSpy).toHaveBeenCalledWith(
        { _id: enrollmentId, student: userId, progressPercentage: { $lte: 100 } },
        expect.objectContaining({
          $set: expect.objectContaining({
            progressPercentage: 100,
            status: 'completed',
          }),
        }),
        { new: true }
      );
    });

    it('recovers safely from concurrent MongoDB 11000 duplicate-key error on initial progress upsert', async () => {
      const { userId, cookie } = mockAuthUser('student', '22');
      const courseId = makeId('29');
      const enrollmentId = makeId('59');
      const progressId = makeId('49');
      const l1 = makeId('31');

      jest.spyOn(Course, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: courseId,
          title: 'Course D',
          slug: 'course-d',
          level: 'Beginner',
          durationHours: 2,
          lessons: [{ _id: l1 }],
          totalLessons: 1,
          isPublished: true,
        }),
      });
      jest.spyOn(Enrollment, 'findOne').mockResolvedValue({
        _id: enrollmentId,
        student: userId,
        course: courseId,
        status: 'active',
        progressPercentage: 0,
        enrolledAt: new Date(),
        completedAt: null,
      });
      jest.spyOn(Progress, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue(null),
      });

      const dupError = Object.assign(new Error('E11000 duplicate key'), {
        code: 11000,
      });
      jest
        .spyOn(Progress, 'findOneAndUpdate')
        .mockRejectedValueOnce(dupError)
        .mockResolvedValueOnce({
          _id: progressId,
          completedLessonIds: [l1],
        })
        .mockResolvedValueOnce({
          _id: progressId,
          completedLessonIds: [l1],
          uniqueCompletedLessons: 1,
          totalLessonsSnapshot: 1,
          progressPercentage: 100,
          lastCompletedAt: new Date(),
        });
      jest.spyOn(Enrollment, 'findOneAndUpdate').mockResolvedValue({
        _id: enrollmentId,
        status: 'completed',
        progressPercentage: 100,
        enrolledAt: new Date(),
        completedAt: new Date(),
        lastAccessedAt: new Date(),
      });

      const res = await request(app)
        .post(`/api/progress/${courseId}/lessons/${l1}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);

      expect(res.status).toBe(200);
      expect(res.body.data.progress.progressPercentage).toBe(100);
    });

    it('forwards unexpected database errors to centralized errorHandler without leaking internals', async () => {
      const { cookie } = mockAuthUser('student', '23');
      const courseId = String(makeId('2a'));
      const lessonId = String(makeId('3a'));

      jest.spyOn(Course, 'findById').mockReturnValue({
        select: jest.fn().mockRejectedValue(new Error('Internal Atlas socket timeout')),
      });
      jest.spyOn(Enrollment, 'findOne').mockResolvedValue(null);
      jest.spyOn(Progress, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue(null),
      });

      const res = await request(app)
        .post(`/api/progress/${courseId}/lessons/${lessonId}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);

      expect(res.status).toBe(500);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INTERNAL_SERVER_ERROR');
      expect(res.body.stack).toBeUndefined();
    });

    it('re-reads latest Progress when concurrent completion alters completedLessonIds size so Enrollment is not overwritten with a stale percentage', async () => {
      const { userId, cookie } = mockAuthUser('student', '24');
      const courseId = makeId('2b');
      const enrollmentId = makeId('5b');
      const progressId = makeId('4b');
      const l1 = makeId('31');
      const l2 = makeId('32');

      jest.spyOn(Course, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: courseId,
          title: 'Concurrent Course',
          slug: 'concurrent-course',
          level: 'Beginner',
          durationHours: 4,
          lessons: [{ _id: l1 }, { _id: l2 }],
          totalLessons: 2,
          isPublished: true,
        }),
      });
      jest.spyOn(Enrollment, 'findOne').mockResolvedValue({
        _id: enrollmentId,
        student: userId,
        course: courseId,
        status: 'active',
        progressPercentage: 0,
        enrolledAt: new Date(),
        completedAt: null,
      });
      jest.spyOn(Progress, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue(null),
      });
      jest
        .spyOn(Progress, 'findOneAndUpdate')
        .mockResolvedValueOnce({
          _id: progressId,
          completedLessonIds: [l1],
        })
        // Conditional $size update returns null because a concurrent request added l2
        .mockResolvedValueOnce(null);
      jest.spyOn(Progress, 'findById').mockResolvedValue({
        _id: progressId,
        completedLessonIds: [l1, l2],
        lastCompletedAt: new Date(),
      });
      const enrUpdateSpy = jest
        .spyOn(Enrollment, 'findOneAndUpdate')
        .mockResolvedValue({
          _id: enrollmentId,
          status: 'completed',
          progressPercentage: 100,
          enrolledAt: new Date(),
          completedAt: new Date(),
          lastAccessedAt: new Date(),
        });

      const res = await request(app)
        .post(`/api/progress/${courseId}/lessons/${l1}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);

      expect(res.status).toBe(200);
      expect(res.body.data.progress.uniqueCompletedLessons).toBe(2);
      expect(res.body.data.progress.progressPercentage).toBe(100);
      expect(enrUpdateSpy).toHaveBeenCalledWith(
        { _id: enrollmentId, student: userId, progressPercentage: { $lte: 100 } },
        expect.objectContaining({
          $set: expect.objectContaining({
            progressPercentage: 100,
            status: 'completed',
          }),
        }),
        { new: true }
      );
    });

    it('recovers Enrollment synchronization when a partial Enrollment failure is followed by a repeated completion request', async () => {
      const { userId, cookie } = mockAuthUser('student', '25');
      const courseId = makeId('2c');
      const enrollmentId = makeId('5c');
      const progressId = makeId('4c');
      const l1 = makeId('31');

      jest.spyOn(Course, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: courseId,
          title: 'Recovery Course',
          slug: 'recovery-course',
          level: 'Beginner',
          durationHours: 3,
          lessons: [{ _id: l1 }],
          totalLessons: 1,
          isPublished: true,
        }),
      });
      jest.spyOn(Enrollment, 'findOne').mockResolvedValue({
        _id: enrollmentId,
        student: userId,
        course: courseId,
        status: 'active',
        progressPercentage: 0,
        enrolledAt: new Date(),
        completedAt: null,
      });
      jest
        .spyOn(Progress, 'findOne')
        .mockReturnValueOnce({ select: jest.fn().mockResolvedValue(null) })
        .mockReturnValueOnce({
          select: jest.fn().mockResolvedValue({
            completedLessonIds: [l1],
            lastCompletedAt: new Date(),
          }),
        });
      jest.spyOn(Progress, 'findOneAndUpdate').mockResolvedValue({
        _id: progressId,
        completedLessonIds: [l1],
        uniqueCompletedLessons: 1,
        totalLessonsSnapshot: 1,
        progressPercentage: 100,
        lastCompletedAt: new Date(),
      });
      jest
        .spyOn(Enrollment, 'findOneAndUpdate')
        .mockRejectedValueOnce(new Error('Transient Enrollment write failure'))
        .mockResolvedValueOnce({
          _id: enrollmentId,
          status: 'completed',
          progressPercentage: 100,
          enrolledAt: new Date(),
          completedAt: new Date(),
          lastAccessedAt: new Date(),
        });

      const firstAttempt = await request(app)
        .post(`/api/progress/${courseId}/lessons/${l1}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);
      expect(firstAttempt.status).toBe(500);

      const retryAttempt = await request(app)
        .post(`/api/progress/${courseId}/lessons/${l1}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);
      expect(retryAttempt.status).toBe(200);
      expect(retryAttempt.body.data.alreadyCompleted).toBe(true);
      expect(retryAttempt.body.data.progress.progressPercentage).toBe(100);
      expect(retryAttempt.body.data.progress.enrollment.status).toBe('completed');
    });

    it('preserves existing completed status and completedAt when a completed enrollment receives another completion', async () => {
      const { userId, cookie } = mockAuthUser('student', '26');
      const courseId = makeId('2d');
      const enrollmentId = makeId('5d');
      const progressId = makeId('4d');
      const l1 = makeId('31');
      const l2 = makeId('32');
      const originalCompletedAt = new Date('2026-12-10T12:00:00.000Z');

      jest.spyOn(Course, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: courseId,
          title: 'Completed Course',
          slug: 'completed-course',
          level: 'Intermediate',
          durationHours: 5,
          lessons: [{ _id: l1 }, { _id: l2 }],
          totalLessons: 2,
          isPublished: true,
        }),
      });
      jest.spyOn(Enrollment, 'findOne').mockResolvedValue({
        _id: enrollmentId,
        student: userId,
        course: courseId,
        status: 'completed',
        progressPercentage: 100,
        enrolledAt: new Date('2026-12-01T00:00:00.000Z'),
        completedAt: originalCompletedAt,
      });
      jest.spyOn(Progress, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          completedLessonIds: [l1],
          lastCompletedAt: new Date(),
        }),
      });
      jest.spyOn(Progress, 'findOneAndUpdate').mockResolvedValue({
        _id: progressId,
        completedLessonIds: [l1, l2],
        uniqueCompletedLessons: 2,
        totalLessonsSnapshot: 2,
        progressPercentage: 100,
        lastCompletedAt: new Date(),
      });
      const enrUpdateSpy = jest
        .spyOn(Enrollment, 'findOneAndUpdate')
        .mockResolvedValue({
          _id: enrollmentId,
          status: 'completed',
          progressPercentage: 100,
          enrolledAt: new Date('2026-12-01T00:00:00.000Z'),
          completedAt: originalCompletedAt,
          lastAccessedAt: new Date(),
        });

      const res = await request(app)
        .post(`/api/progress/${courseId}/lessons/${l2}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);

      expect(res.status).toBe(200);
      expect(enrUpdateSpy).toHaveBeenCalledWith(
        { _id: enrollmentId, student: userId, progressPercentage: { $lte: 100 } },
        expect.objectContaining({
          $set: expect.objectContaining({
            status: 'completed',
            completedAt: originalCompletedAt,
          }),
        }),
        { new: true }
      );
    });

    it('recalculates progress from authoritative course lessons when lessons are added or removed', async () => {
      const { userId, cookie } = mockAuthUser('student', '27');
      const courseId = makeId('2e');
      const enrollmentId = makeId('5e');
      const progressId = makeId('4e');
      const l1 = makeId('31');
      const l2 = makeId('32');
      const removedLesson = makeId('98');

      // Course now has [l1, l2] (l2 added, removedLesson deleted), stale snapshot was 1
      jest.spyOn(Course, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: courseId,
          title: 'Evolving Course',
          slug: 'evolving-course',
          level: 'Beginner',
          durationHours: 4,
          lessons: [{ _id: l1 }, { _id: l2 }],
          totalLessons: 2,
          isPublished: true,
        }),
      });
      jest.spyOn(Enrollment, 'findOne').mockResolvedValue({
        _id: enrollmentId,
        student: userId,
        course: courseId,
        status: 'active',
        progressPercentage: 100,
        enrolledAt: new Date(),
        completedAt: null,
      });
      jest.spyOn(Progress, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          completedLessonIds: [l1, removedLesson],
          lastCompletedAt: new Date(),
        }),
      });
      const progressUpdateSpy = jest
        .spyOn(Progress, 'findOneAndUpdate')
        .mockResolvedValueOnce({
          _id: progressId,
          completedLessonIds: [l1, removedLesson],
        })
        .mockResolvedValueOnce({
          _id: progressId,
          completedLessonIds: [l1],
        })
        .mockResolvedValueOnce({
          _id: progressId,
          completedLessonIds: [l1],
          uniqueCompletedLessons: 1,
          totalLessonsSnapshot: 2,
          progressPercentage: 50,
          lastCompletedAt: new Date(),
        });
      jest.spyOn(Enrollment, 'findOneAndUpdate').mockResolvedValue({
        _id: enrollmentId,
        status: 'active',
        progressPercentage: 50,
        enrolledAt: new Date(),
        completedAt: null,
        lastAccessedAt: new Date(),
      });

      const res = await request(app)
        .post(`/api/progress/${courseId}/lessons/${l1}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);

      expect(res.status).toBe(200);
      expect(res.body.data.progress.completedLessonIds).toEqual([String(l1)]);
      expect(res.body.data.progress.uniqueCompletedLessons).toBe(1);
      expect(res.body.data.progress.totalLessonsSnapshot).toBe(2);
      expect(res.body.data.progress.progressPercentage).toBe(50);
      expect(progressUpdateSpy).toHaveBeenNthCalledWith(
        2,
        { _id: progressId },
        { $pull: { completedLessonIds: { $nin: [l1, l2] } } },
        { new: true }
      );
    });

    it('prevents a stale concurrent completion from overwriting a newer higher Enrollment progressPercentage or completed status when executing Enrollment sync last', async () => {
      const { userId, cookie } = mockAuthUser('student', '28');
      const courseId = makeId('2f');
      const enrollmentId = makeId('5f');
      const progressId = makeId('4f');
      const l1 = makeId('31');
      const l2 = makeId('32');

      const enrollmentStore = {
        _id: enrollmentId,
        student: userId,
        course: courseId,
        status: 'active',
        progressPercentage: 0,
        enrolledAt: new Date('2026-12-17T00:00:00.000Z'),
        completedAt: null,
        lastAccessedAt: new Date('2026-12-17T00:00:00.000Z'),
      };

      const progressStore = {
        _id: progressId,
        student: userId,
        course: courseId,
        enrollment: enrollmentId,
        completedLessonIds: [],
        uniqueCompletedLessons: 0,
        totalLessonsSnapshot: 2,
        progressPercentage: 0,
        lastCompletedAt: null,
      };

      jest.spyOn(Course, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: courseId,
          title: 'Interleaving Course',
          slug: 'interleaving-course',
          level: 'Beginner',
          durationHours: 4,
          lessons: [{ _id: l1 }, { _id: l2 }],
          totalLessons: 2,
          isPublished: true,
        }),
      });

      jest.spyOn(Enrollment, 'findOne').mockImplementation(async () => ({
        ...enrollmentStore,
      }));
      jest.spyOn(Enrollment, 'findById').mockImplementation(async () => ({
        ...enrollmentStore,
      }));

      jest.spyOn(Progress, 'findOne').mockReturnValue({
        select: jest.fn().mockImplementation(async () => ({
          completedLessonIds: [...progressStore.completedLessonIds],
          lastCompletedAt: progressStore.lastCompletedAt,
          totalLessonsSnapshot: progressStore.totalLessonsSnapshot,
        })),
      });
      jest.spyOn(Progress, 'findById').mockImplementation(async () => ({
        ...progressStore,
        completedLessonIds: [...progressStore.completedLessonIds],
      }));

      jest
        .spyOn(Progress, 'findOneAndUpdate')
        .mockImplementation(async (filter, update) => {
          if (update.$addToSet?.completedLessonIds) {
            const lid = String(update.$addToSet.completedLessonIds);
            if (!progressStore.completedLessonIds.some((id) => String(id) === lid)) {
              progressStore.completedLessonIds.push(update.$addToSet.completedLessonIds);
            }
            if (update.$set?.totalLessonsSnapshot !== undefined) {
              progressStore.totalLessonsSnapshot = update.$set.totalLessonsSnapshot;
            }
            return {
              ...progressStore,
              completedLessonIds: [...progressStore.completedLessonIds],
            };
          }
          if (filter.completedLessonIds?.$size !== undefined) {
            if (progressStore.completedLessonIds.length !== filter.completedLessonIds.$size) {
              return null;
            }
          }
          if (update.$set) {
            Object.assign(progressStore, update.$set);
          }
          return {
            ...progressStore,
            completedLessonIds: [...progressStore.completedLessonIds],
          };
        });

      let releaseRequestAEnrollment;
      const requestABeforeEnrollment = new Promise((resolve) => {
        releaseRequestAEnrollment = resolve;
      });
      let notifyRequestAAtEnrollment;
      const requestAReachedEnrollment = new Promise((resolve) => {
        notifyRequestAAtEnrollment = resolve;
      });

      let enrollmentCallCount = 0;
      jest
        .spyOn(Enrollment, 'findOneAndUpdate')
        .mockImplementation(async (filter, update) => {
          enrollmentCallCount += 1;
          if (enrollmentCallCount === 1) {
            // Request A (50%) reaches Enrollment update first, then yields until Request B finishes
            notifyRequestAAtEnrollment();
            await requestABeforeEnrollment;
          }
          if (
            filter.progressPercentage?.$lte !== undefined &&
            enrollmentStore.progressPercentage > filter.progressPercentage.$lte
          ) {
            return null;
          }
          Object.assign(enrollmentStore, update.$set);
          return { ...enrollmentStore };
        });

      const reqA = request(app)
        .post(`/api/progress/${courseId}/lessons/${l1}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .then((res) => res);

      await requestAReachedEnrollment;

      // Request B (l2 -> 100%) runs and completes Enrollment sync while Request A is paused
      const resB = await request(app)
        .post(`/api/progress/${courseId}/lessons/${l2}/complete`)
        .set('Cookie', [cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);

      expect(resB.status).toBe(200);
      expect(resB.body.data.progress.progressPercentage).toBe(100);
      expect(enrollmentStore.progressPercentage).toBe(100);
      expect(enrollmentStore.status).toBe('completed');

      // Now Request A resumes and performs its stale Enrollment sync LAST
      releaseRequestAEnrollment();
      const resA = await reqA;

      expect(resA.status).toBe(200);
      // Authoritative Enrollment in DB must NOT be overwritten back to 50% or 'active'
      expect(enrollmentStore.progressPercentage).toBe(100);
      expect(enrollmentStore.status).toBe('completed');
      expect(resA.body.data.progress.enrollment.progressPercentage).toBe(100);
      expect(resA.body.data.progress.enrollment.status).toBe('completed');
      expect(resA.body.data.progress.progressPercentage).toBe(100);
    });
  });
});
