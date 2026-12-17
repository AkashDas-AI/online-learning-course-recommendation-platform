import { afterEach, describe, expect, it, jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../app.js';
import env from '../config/env.js';
import Category from '../models/Category.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import Progress from '../models/Progress.js';
import User from '../models/User.js';

const STUDENT_ID = '65f000000000000000000011';
const INSTRUCTOR_A_ID = '65f000000000000000000022';
const INSTRUCTOR_B_ID = '65f000000000000000000033';
const ADMIN_ID = '65f000000000000000000044';
const CATEGORY_ID = '65f000000000000000000101';
const COURSE_ID = '65f000000000000000000201';
const LESSON_1_ID = '65f000000000000000000301';
const LESSON_2_ID = '65f000000000000000000302';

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

const mockChain = (value) => {
  const chain = {
    select: jest.fn(() => chain),
    populate: jest.fn(() => chain),
    sort: jest.fn(() => chain),
    skip: jest.fn(() => chain),
    limit: jest.fn(() => chain),
    lean: jest.fn(() => Promise.resolve(value)),
    then: (resolve, reject) => Promise.resolve(value).then(resolve, reject),
  };
  return chain;
};

describe('Phase 11 Task 4: End-to-End Workflow & Edge-Case Integration', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('executes full instructor course lifecycle, ownership isolation, admin override, and dependency conflict protection', async () => {
    const { token: csrfToken, csrfCookie } = await issueCsrfPair();
    const instAToken = makeJwt(INSTRUCTOR_A_ID, 'instructor');
    const instBToken = makeJwt(INSTRUCTOR_B_ID, 'instructor');
    const adminToken = makeJwt(ADMIN_ID, 'admin');

    jest.spyOn(User, 'findById').mockImplementation((id) => {
      const roles = {
        [INSTRUCTOR_A_ID]: { _id: INSTRUCTOR_A_ID, role: 'instructor', isActive: true, tokenVersion: 0 },
        [INSTRUCTOR_B_ID]: { _id: INSTRUCTOR_B_ID, role: 'instructor', isActive: true, tokenVersion: 0 },
        [ADMIN_ID]: { _id: ADMIN_ID, role: 'admin', isActive: true, tokenVersion: 0 },
      };
      return Promise.resolve(roles[String(id)] || null);
    });

    jest.spyOn(Category, 'findById').mockReturnValue(
      mockChain({ _id: CATEGORY_ID, isActive: true })
    );
    jest.spyOn(Course, 'findOne').mockReturnValue(mockChain(null));

    const courseDoc = {
      _id: COURSE_ID,
      title: 'Fullstack Testing Workflow',
      slug: 'fullstack-testing-workflow',
      description: 'End-to-end instructor workflow validation course.',
      category: CATEGORY_ID,
      instructor: INSTRUCTOR_A_ID,
      level: 'Intermediate',
      tags: ['testing'],
      durationHours: 6,
      lessons: [{ _id: LESSON_1_ID, title: 'Intro', durationMinutes: 15, order: 1 }],
      totalLessons: 1,
      isPublished: false,
      save: jest.fn().mockImplementation(function saveDoc() {
        return Promise.resolve(this);
      }),
      populate: jest.fn().mockImplementation(function popDoc() {
        return Promise.resolve(this);
      }),
      deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
    };

    jest.spyOn(Course, 'create').mockResolvedValue(courseDoc);
    jest.spyOn(Course, 'findById').mockResolvedValue(courseDoc);
    jest.spyOn(Course, 'findByIdAndDelete').mockResolvedValue(courseDoc);

    // 1. Instructor A creates draft course
    const createRes = await request(app)
      .post('/api/courses')
      .set('Cookie', [`${env.cookieName}=${instAToken}`, csrfCookie])
      .set('X-CSRF-Token', csrfToken)
      .send({
        title: 'Fullstack Testing Workflow',
        description: 'End-to-end instructor workflow validation course.',
        category: CATEGORY_ID,
        level: 'Intermediate',
        durationHours: 6,
        lessons: [{ title: 'Intro', durationMinutes: 15, order: 1 }],
      });
    expect(createRes.status).toBe(201);
    expect(courseDoc.isPublished).toBe(false);

    // 2. Instructor B cannot edit Instructor A's course
    const nonOwnerEdit = await request(app)
      .patch(`/api/courses/${COURSE_ID}`)
      .set('Cookie', [`${env.cookieName}=${instBToken}`, csrfCookie])
      .set('X-CSRF-Token', csrfToken)
      .send({ title: 'Hijacked Title' });
    expect(nonOwnerEdit.status).toBe(403);

    // 3. Instructor A publishes course
    const publishRes = await request(app)
      .patch(`/api/courses/${COURSE_ID}/publish`)
      .set('Cookie', [`${env.cookieName}=${instAToken}`, csrfCookie])
      .set('X-CSRF-Token', csrfToken);
    expect(publishRes.status).toBe(200);
    expect(courseDoc.isPublished).toBe(true);

    // 4. Admin can unpublish Instructor A's course
    const adminUnpublish = await request(app)
      .patch(`/api/courses/${COURSE_ID}/unpublish`)
      .set('Cookie', [`${env.cookieName}=${adminToken}`, csrfCookie])
      .set('X-CSRF-Token', csrfToken);
    expect(adminUnpublish.status).toBe(200);
    expect(courseDoc.isPublished).toBe(false);

    // 5. Deletion blocked (409) when enrollment dependency exists
    jest.spyOn(Enrollment, 'exists').mockResolvedValue({ _id: 'enr-1' });
    jest.spyOn(Progress, 'exists').mockResolvedValue(null);
    const blockedDelete = await request(app)
      .delete(`/api/courses/${COURSE_ID}`)
      .set('Cookie', [`${env.cookieName}=${instAToken}`, csrfCookie])
      .set('X-CSRF-Token', csrfToken);
    expect(blockedDelete.status).toBe(409);
    expect(blockedDelete.body.error.code).toBe('COURSE_HAS_DEPENDENCIES');

    // 6. Deletion succeeds once no dependencies remain
    Enrollment.exists.mockResolvedValue(null);
    const cleanDelete = await request(app)
      .delete(`/api/courses/${COURSE_ID}`)
      .set('Cookie', [`${env.cookieName}=${instAToken}`, csrfCookie])
      .set('X-CSRF-Token', csrfToken);
    expect(cleanDelete.status).toBe(200);
    expect(Course.findByIdAndDelete).toHaveBeenCalledWith(COURSE_ID);
  });

  it('handles course unpublished before enrollment (404) and sequential lesson completion to 100% with idempotency', async () => {
    const { token: csrfToken, csrfCookie } = await issueCsrfPair();
    const studentToken = makeJwt(STUDENT_ID, 'student');

    jest.spyOn(User, 'findById').mockResolvedValue({
      _id: STUDENT_ID,
      role: 'student',
      isActive: true,
      tokenVersion: 0,
    });

    // Edge case: Course unpublished between catalog browse and enrollment POST
    jest.spyOn(Course, 'findById').mockReturnValue(
      mockChain({ _id: COURSE_ID, isPublished: false })
    );
    const unpublishedEnroll = await request(app)
      .post('/api/enrollments')
      .set('Cookie', [`${env.cookieName}=${studentToken}`, csrfCookie])
      .set('X-CSRF-Token', csrfToken)
      .send({ courseId: COURSE_ID });
    expect(unpublishedEnroll.status).toBe(404);
    expect(unpublishedEnroll.body.error.code).toBe('COURSE_NOT_FOUND');

    // Published course with 2 lessons -> complete lesson 1 (50%), lesson 2 (100% + completed), repeat lesson 2 (idempotent)
    Course.findById.mockReturnValue(
      mockChain({
        _id: COURSE_ID,
        title: 'Two-Lesson Course',
        isPublished: true,
        lessons: [
          { _id: LESSON_1_ID, title: 'L1', order: 1 },
          { _id: LESSON_2_ID, title: 'L2', order: 2 },
        ],
      })
    );

    const enrollmentDoc = {
      _id: '65f000000000000000000401',
      student: STUDENT_ID,
      course: COURSE_ID,
      status: 'active',
      progressPercentage: 0,
      completedAt: null,
    };
    jest.spyOn(Enrollment, 'findOne').mockImplementation(() => mockChain(enrollmentDoc));

    let completedIds = [];
    jest.spyOn(Progress, 'findOneAndUpdate').mockImplementation((_filter, update) => {
      if (update?.$addToSet?.completedLessonIds) {
        const lessonId = String(update.$addToSet.completedLessonIds);
        if (!completedIds.includes(lessonId)) {
          completedIds = [...completedIds, lessonId];
        }
      }
      const pct = Math.round((completedIds.length / 2) * 100);
      return Promise.resolve({
        _id: '65f000000000000000000501',
        student: STUDENT_ID,
        course: COURSE_ID,
        completedLessonIds: [...completedIds],
        uniqueCompletedLessons: completedIds.length,
        totalLessonsSnapshot: 2,
        progressPercentage: pct,
        lastCompletedAt: new Date(),
      });
    });
    jest.spyOn(Progress, 'findOne').mockImplementation(() =>
      mockChain({
        _id: '65f000000000000000000501',
        student: STUDENT_ID,
        course: COURSE_ID,
        completedLessonIds: [...completedIds],
        totalLessonsSnapshot: 2,
        progressPercentage: Math.round((completedIds.length / 2) * 100),
      })
    );
    jest.spyOn(Progress, 'updateOne').mockResolvedValue({ modifiedCount: 1 });
    jest.spyOn(Enrollment, 'findOneAndUpdate').mockImplementation((_q, upd) => {
      const next = upd.$set || upd;
      enrollmentDoc.progressPercentage = next.progressPercentage ?? enrollmentDoc.progressPercentage;
      enrollmentDoc.status = next.status ?? enrollmentDoc.status;
      enrollmentDoc.completedAt = next.completedAt ?? enrollmentDoc.completedAt;
      return mockChain(enrollmentDoc);
    });

    const step1 = await request(app)
      .post(`/api/progress/${COURSE_ID}/lessons/${LESSON_1_ID}/complete`)
      .set('Cookie', [`${env.cookieName}=${studentToken}`, csrfCookie])
      .set('X-CSRF-Token', csrfToken);
    expect(step1.status).toBe(200);
    expect(step1.body.data.progress.progressPercentage).toBe(50);
    expect(step1.body.data.progress.enrollment.status).toBe('active');

    const step2 = await request(app)
      .post(`/api/progress/${COURSE_ID}/lessons/${LESSON_2_ID}/complete`)
      .set('Cookie', [`${env.cookieName}=${studentToken}`, csrfCookie])
      .set('X-CSRF-Token', csrfToken);
    expect(step2.status).toBe(200);
    expect(step2.body.data.progress.progressPercentage).toBe(100);
    expect(step2.body.data.progress.enrollment.status).toBe('completed');

    const repeatStep2 = await request(app)
      .post(`/api/progress/${COURSE_ID}/lessons/${LESSON_2_ID}/complete`)
      .set('Cookie', [`${env.cookieName}=${studentToken}`, csrfCookie])
      .set('X-CSRF-Token', csrfToken);
    expect(repeatStep2.status).toBe(200);
    expect(repeatStep2.body.data.progress.progressPercentage).toBe(100);
    expect(repeatStep2.body.data.progress.completedLessonIds).toHaveLength(2);
  });

  it('enforces session revocation after logout and DB-authoritative role changes across protected routes', async () => {
    const { token: csrfToken, csrfCookie } = await issueCsrfPair();
    const staleToken = makeJwt(STUDENT_ID, 'student', 0);

    // Logout increments tokenVersion to 1
    jest.spyOn(User, 'findByIdAndUpdate').mockResolvedValue({ _id: STUDENT_ID, tokenVersion: 1 });
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', [`${env.cookieName}=${staleToken}`, csrfCookie])
      .set('X-CSRF-Token', csrfToken);
    expect(logoutRes.status).toBe(200);

    // Subsequent API call with pre-logout JWT (tv: 0) is rejected because DB has tv: 1
    jest.spyOn(User, 'findById').mockResolvedValue({
      _id: STUDENT_ID,
      role: 'student',
      isActive: true,
      tokenVersion: 1,
    });
    const revokedAccess = await request(app)
      .get('/api/enrollments')
      .set('Cookie', [`${env.cookieName}=${staleToken}`]);
    expect(revokedAccess.status).toBe(401);

    // DB-authoritative role change: student promoted to instructor in DB with current tv=1
    // is denied student-only /api/enrollments (403) even if JWT still says role: 'student'
    const currentJwtWithOldRoleClaim = makeJwt(STUDENT_ID, 'student', 1);
    User.findById.mockResolvedValue({
      _id: STUDENT_ID,
      role: 'instructor',
      isActive: true,
      tokenVersion: 1,
    });
    const demotedStudentRoute = await request(app)
      .get('/api/enrollments')
      .set('Cookie', [`${env.cookieName}=${currentJwtWithOldRoleClaim}`]);
    expect(demotedStudentRoute.status).toBe(403);
  });
});
