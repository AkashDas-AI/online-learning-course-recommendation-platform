import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import env from '../config/env.js';
import Category from '../models/Category.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import Progress from '../models/Progress.js';
import User from '../models/User.js';
import { signAuthToken } from '../utils/token.js';

const CSRF_VALUE = 'c'.repeat(64);
const CSRF_COOKIE = `${env.csrfCookieName}=${CSRF_VALUE}`;

const makeId = (hexTail) =>
  new mongoose.Types.ObjectId(`65f0000000000000000000${hexTail}`);

const mockAuthUser = (role, idTail = '01') => {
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

const buildQueryChain = (resolvedValue) => {
  const chain = {
    populate: jest.fn(() => chain),
    sort: jest.fn(() => chain),
    skip: jest.fn(() => chain),
    limit: jest.fn().mockResolvedValue(resolvedValue),
    select: jest.fn().mockResolvedValue(resolvedValue),
  };
  return chain;
};

describe('Course Management API (/api/courses)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Public Course Browsing', () => {
    it('lists published courses with search, category slug, level, sort, and pagination metadata', async () => {
      const catId = makeId('10');
      const sampleCourses = [
        { _id: makeId('21'), title: 'MERN Engineering', isPublished: true },
      ];

      jest
        .spyOn(Category, 'findOne')
        .mockReturnValue({ select: jest.fn().mockResolvedValue({ _id: catId }) });
      const findSpy = jest
        .spyOn(Course, 'find')
        .mockReturnValue(buildQueryChain(sampleCourses));
      jest.spyOn(Course, 'countDocuments').mockResolvedValue(15);

      const response = await request(app).get(
        '/api/courses?search=MERN&category=web-dev&level=Intermediate&sort=rating&page=2&limit=5'
      );

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.courses).toHaveLength(1);
      expect(response.body.data.pagination).toEqual({
        page: 2,
        limit: 5,
        totalItems: 15,
        totalPages: 3,
        hasNextPage: true,
        hasPrevPage: true,
      });

      const appliedFilter = findSpy.mock.calls[0][0];
      expect(appliedFilter.isPublished).toBe(true);
      expect(appliedFilter.category).toEqual(catId);
      expect(appliedFilter.level).toBe('Intermediate');
      expect(appliedFilter.$or).toHaveLength(3);
    });

    it('rejects invalid query parameters with 400 VALIDATION_ERROR', async () => {
      const response = await request(app).get(
        '/api/courses?page=0&limit=99&level=Expert&sort=random'
      );

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.details.length).toBeGreaterThanOrEqual(4);
    });

    it('returns published course details and hides unpublished courses with 404', async () => {
      const courseId = makeId('31');
      const publishedChain = {
        populate: jest.fn().mockReturnThis(),
      };
      publishedChain.populate
        .mockReturnValueOnce(publishedChain)
        .mockResolvedValueOnce({
          _id: courseId,
          title: 'Published Course',
          isPublished: true,
        });

      const findOneSpy = jest
        .spyOn(Course, 'findOne')
        .mockReturnValueOnce(publishedChain);

      const okRes = await request(app).get(`/api/courses/${courseId}`);
      expect(okRes.status).toBe(200);
      expect(okRes.body.data.course.title).toBe('Published Course');
      expect(findOneSpy).toHaveBeenCalledWith({
        _id: String(courseId),
        isPublished: true,
      });

      const missingChain = { populate: jest.fn().mockReturnThis() };
      missingChain.populate
        .mockReturnValueOnce(missingChain)
        .mockResolvedValueOnce(null);
      jest.spyOn(Course, 'findOne').mockReturnValueOnce(missingChain);

      const hiddenRes = await request(app).get(`/api/courses/${courseId}`);
      expect(hiddenRes.status).toBe(404);
      expect(hiddenRes.body.error.code).toBe('COURSE_NOT_FOUND');
    });

    it('rejects malformed MongoDB course IDs with 400 VALIDATION_ERROR', async () => {
      const response = await request(app).get('/api/courses/not-a-valid-id');

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Access Control & RBAC', () => {
    it('denies guest and student access to management endpoints', async () => {
      const guestList = await request(app).get('/api/courses/manage');
      expect(guestList.status).toBe(401);

      const student = mockAuthUser('student', '05');
      const studentList = await request(app)
        .get('/api/courses/manage')
        .set('Cookie', [student.cookie]);
      const studentCreate = await request(app)
        .post('/api/courses')
        .set('Cookie', [student.cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({ title: 'Blocked' });

      expect(studentList.status).toBe(403);
      expect(studentList.body.error.code).toBe('FORBIDDEN');
      expect(studentCreate.status).toBe(403);
      expect(studentCreate.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('Course Creation & Management Listing', () => {
    it('creates an unpublished course assigned to req.user and ignores injected instructor/isPublished', async () => {
      const instructor = mockAuthUser('instructor', '11');
      const catId = makeId('12');

      jest
        .spyOn(Category, 'findById')
        .mockReturnValue({ select: jest.fn().mockResolvedValue({ _id: catId, isActive: true }) });
      jest
        .spyOn(Course, 'findOne')
        .mockReturnValue({ select: jest.fn().mockResolvedValue(null) });
      const createSpy = jest
        .spyOn(Course, 'create')
        .mockImplementation(async (doc) => ({ _id: makeId('40'), ...doc }));

      const response = await request(app)
        .post('/api/courses')
        .set('Cookie', [instructor.cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({
          title: 'Node.js API Architecture',
          description: 'Learn modular Express and MongoDB backend architecture.',
          category: String(catId),
          level: 'Intermediate',
          durationHours: 12,
          tags: ['Node.js', 'Express'],
          instructor: String(makeId('99')),
          isPublished: true,
        });

      expect(response.status).toBe(201);
      expect(createSpy).toHaveBeenCalledTimes(1);
      const createdArg = createSpy.mock.calls[0][0];
      expect(createdArg.instructor).toBe(instructor.userId);
      expect(createdArg.isPublished).toBe(false);
      expect(createdArg.slug).toBe('nodejs-api-architecture');
    });

    it('scopes /api/courses/manage to own courses for instructors and allows all for admins', async () => {
      const instructor = mockAuthUser('instructor', '11');
      const findInstructorSpy = jest
        .spyOn(Course, 'find')
        .mockReturnValue(buildQueryChain([]));
      jest.spyOn(Course, 'countDocuments').mockResolvedValue(0);

      await request(app)
        .get('/api/courses/manage')
        .set('Cookie', [instructor.cookie]);
      expect(findInstructorSpy.mock.calls[0][0].instructor).toBe(
        instructor.userId
      );

      jest.restoreAllMocks();
      const admin = mockAuthUser('admin', '12');
      const findAdminSpy = jest
        .spyOn(Course, 'find')
        .mockReturnValue(buildQueryChain([]));
      jest.spyOn(Course, 'countDocuments').mockResolvedValue(0);

      await request(app)
        .get('/api/courses/manage')
        .set('Cookie', [admin.cookie]);
      expect(findAdminSpy.mock.calls[0][0].instructor).toBeUndefined();
    });

    it('filters /api/courses/manage by boolean isPublished and rejects non-boolean values', async () => {
      const admin = mockAuthUser('admin', '12');
      const findSpy = jest
        .spyOn(Course, 'find')
        .mockReturnValue(buildQueryChain([]));
      jest.spyOn(Course, 'countDocuments').mockResolvedValue(40);

      const pubRes = await request(app)
        .get('/api/courses/manage?page=1&limit=1&isPublished=true')
        .set('Cookie', [admin.cookie]);
      expect(pubRes.status).toBe(200);
      expect(findSpy.mock.calls[0][0].isPublished).toBe(true);
      expect(pubRes.body.data.pagination.totalItems).toBe(40);

      const draftRes = await request(app)
        .get('/api/courses/manage?page=1&limit=1&isPublished=false')
        .set('Cookie', [admin.cookie]);
      expect(draftRes.status).toBe(200);
      expect(findSpy.mock.calls[1][0].isPublished).toBe(false);

      const invalidRes = await request(app)
        .get('/api/courses/manage?isPublished=not-a-boolean')
        .set('Cookie', [admin.cookie]);
      expect(invalidRes.status).toBe(400);
      expect(invalidRes.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Ownership, Updates, Publishing & Safe Deletion', () => {
    it('prevents an instructor from updating another instructor course', async () => {
      const instructorA = mockAuthUser('instructor', '11');
      const otherInstructorId = makeId('99');
      const courseId = makeId('50');

      jest.spyOn(Course, 'findById').mockResolvedValue({
        _id: courseId,
        instructor: otherInstructorId,
      });

      const response = await request(app)
        .patch(`/api/courses/${courseId}`)
        .set('Cookie', [instructorA.cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({ title: 'Hijacked Title' });

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });

    it('updates allowlisted fields for owner and ignores privileged fields', async () => {
      const instructor = mockAuthUser('instructor', '11');
      const courseId = makeId('51');
      const saveMock = jest.fn().mockResolvedValue(true);

      const courseDoc = {
        _id: courseId,
        title: 'Old Title',
        description: 'Old description text here.',
        instructor: instructor.userId,
        averageRating: 4.5,
        isPublished: false,
        lessons: [],
        save: saveMock,
      };
      jest.spyOn(Course, 'findById').mockResolvedValue(courseDoc);

      const response = await request(app)
        .patch(`/api/courses/${courseId}`)
        .set('Cookie', [instructor.cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({
          title: 'Updated Title',
          averageRating: 5,
          isPublished: true,
          instructor: String(makeId('99')),
        });

      expect(response.status).toBe(200);
      expect(saveMock).toHaveBeenCalledTimes(1);
      expect(courseDoc.title).toBe('Updated Title');
      expect(courseDoc.averageRating).toBe(4.5);
      expect(courseDoc.isPublished).toBe(false);
      expect(courseDoc.instructor).toBe(instructor.userId);
    });

    it('enforces lesson requirement when publishing and allows unpublishing', async () => {
      const instructor = mockAuthUser('instructor', '11');
      const courseId = makeId('52');
      const saveMock = jest.fn().mockResolvedValue(true);

      const emptyLessonsCourse = {
        _id: courseId,
        instructor: instructor.userId,
        lessons: [],
        isPublished: false,
        save: saveMock,
      };
      jest.spyOn(Course, 'findById').mockResolvedValue(emptyLessonsCourse);

      const failPub = await request(app)
        .patch(`/api/courses/${courseId}/publish`)
        .set('Cookie', [instructor.cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);

      expect(failPub.status).toBe(400);
      expect(failPub.body.error.code).toBe('PUBLISH_REQUIREMENTS_NOT_MET');

      emptyLessonsCourse.lessons = [{ title: 'Lesson 1', durationMinutes: 10, order: 1 }];
      const okPub = await request(app)
        .patch(`/api/courses/${courseId}/publish`)
        .set('Cookie', [instructor.cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);
      expect(okPub.status).toBe(200);
      expect(emptyLessonsCourse.isPublished).toBe(true);

      const okUnpub = await request(app)
        .patch(`/api/courses/${courseId}/unpublish`)
        .set('Cookie', [instructor.cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);
      expect(okUnpub.status).toBe(200);
      expect(emptyLessonsCourse.isPublished).toBe(false);
    });

    it('blocks deletion with 409 when enrollments or progress exist and deletes when none exist', async () => {
      const admin = mockAuthUser('admin', '12');
      const courseId = makeId('53');

      jest.spyOn(Course, 'findById').mockResolvedValue({
        _id: courseId,
        instructor: makeId('11'),
      });
      jest.spyOn(Enrollment, 'exists').mockResolvedValue({ _id: makeId('70') });
      jest.spyOn(Progress, 'exists').mockResolvedValue(null);
      const deleteSpy = jest.spyOn(Course, 'findByIdAndDelete').mockResolvedValue(null);

      const blockedByEnrollment = await request(app)
        .delete(`/api/courses/${courseId}`)
        .set('Cookie', [admin.cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);

      expect(blockedByEnrollment.status).toBe(409);
      expect(blockedByEnrollment.body.error.code).toBe('COURSE_HAS_DEPENDENCIES');
      expect(deleteSpy).not.toHaveBeenCalled();

      jest.spyOn(Enrollment, 'exists').mockResolvedValue(null);
      jest.spyOn(Progress, 'exists').mockResolvedValue({ _id: makeId('71') });

      const blockedByProgress = await request(app)
        .delete(`/api/courses/${courseId}`)
        .set('Cookie', [admin.cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);

      expect(blockedByProgress.status).toBe(409);
      expect(blockedByProgress.body.error.code).toBe('COURSE_HAS_DEPENDENCIES');
      expect(deleteSpy).not.toHaveBeenCalled();

      jest.spyOn(Enrollment, 'exists').mockResolvedValue(null);
      jest.spyOn(Progress, 'exists').mockResolvedValue(null);
      deleteSpy.mockResolvedValue({ _id: courseId });

      const okDel = await request(app)
        .delete(`/api/courses/${courseId}`)
        .set('Cookie', [admin.cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);

      expect(okDel.status).toBe(200);
      expect(deleteSpy).toHaveBeenCalledWith(String(courseId));
    });

    it('enforces ownership on GET /manage/:id, publish, unpublish, and DELETE while allowing admin access', async () => {
      const instructorAId = makeId('11');
      const courseId = makeId('54');

      // Instructor A retrieves own managed course
      const instructorA = mockAuthUser('instructor', '11');
      const ownChain = { populate: jest.fn().mockReturnThis() };
      ownChain.populate
        .mockReturnValueOnce(ownChain)
        .mockResolvedValueOnce({
          _id: courseId,
          title: 'Owner Course',
          instructor: { _id: instructorAId, name: 'Instructor A' },
        });
      jest.spyOn(Course, 'findById').mockReturnValueOnce(ownChain);

      const ownerGetRes = await request(app)
        .get(`/api/courses/manage/${courseId}`)
        .set('Cookie', [instructorA.cookie]);
      expect(ownerGetRes.status).toBe(200);
      expect(ownerGetRes.body.data.course.title).toBe('Owner Course');

      // Instructor B denied GET /manage/:id, publish, unpublish, and DELETE
      jest.restoreAllMocks();
      const instructorB = mockAuthUser('instructor', '22');
      const otherGetChain = { populate: jest.fn().mockReturnThis() };
      otherGetChain.populate
        .mockReturnValueOnce(otherGetChain)
        .mockResolvedValueOnce({
          _id: courseId,
          title: 'Owner Course',
          instructor: { _id: instructorAId, name: 'Instructor A' },
        });
      jest.spyOn(Course, 'findById').mockReturnValueOnce(otherGetChain);

      const bGetRes = await request(app)
        .get(`/api/courses/manage/${courseId}`)
        .set('Cookie', [instructorB.cookie]);
      expect(bGetRes.status).toBe(403);
      expect(bGetRes.body.error.code).toBe('FORBIDDEN');

      jest.spyOn(Course, 'findById').mockResolvedValue({
        _id: courseId,
        instructor: instructorAId,
        lessons: [{ title: 'L1', durationMinutes: 10, order: 1 }],
        isPublished: false,
      });
      const deleteSpy = jest.spyOn(Course, 'findByIdAndDelete').mockResolvedValue(null);

      const bPublishRes = await request(app)
        .patch(`/api/courses/${courseId}/publish`)
        .set('Cookie', [instructorB.cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);
      const bUnpublishRes = await request(app)
        .patch(`/api/courses/${courseId}/unpublish`)
        .set('Cookie', [instructorB.cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);
      const bDeleteRes = await request(app)
        .delete(`/api/courses/${courseId}`)
        .set('Cookie', [instructorB.cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);

      expect(bPublishRes.status).toBe(403);
      expect(bUnpublishRes.status).toBe(403);
      expect(bDeleteRes.status).toBe(403);
      expect(deleteSpy).not.toHaveBeenCalled();

      // Admin retains elevated access to view and update another instructor's course
      jest.restoreAllMocks();
      const admin = mockAuthUser('admin', '12');
      const adminGetChain = { populate: jest.fn().mockReturnThis() };
      adminGetChain.populate
        .mockReturnValueOnce(adminGetChain)
        .mockResolvedValueOnce({
          _id: courseId,
          title: 'Owner Course',
          instructor: { _id: instructorAId, name: 'Instructor A' },
        });
      jest.spyOn(Course, 'findById').mockReturnValueOnce(adminGetChain);

      const adminGetRes = await request(app)
        .get(`/api/courses/manage/${courseId}`)
        .set('Cookie', [admin.cookie]);
      expect(adminGetRes.status).toBe(200);

      const saveMock = jest.fn().mockResolvedValue(true);
      jest.spyOn(Course, 'findById').mockResolvedValueOnce({
        _id: courseId,
        title: 'Owner Course',
        instructor: instructorAId,
        isPublished: false,
        save: saveMock,
      });
      const adminPatchRes = await request(app)
        .patch(`/api/courses/${courseId}`)
        .set('Cookie', [admin.cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({ title: 'Admin Moderated Title' });

      expect(adminPatchRes.status).toBe(200);
      expect(saveMock).toHaveBeenCalledTimes(1);
    });

    it('returns 404 COURSE_NOT_FOUND for missing managed course and 400 VALIDATION_ERROR for malformed IDs on management endpoints', async () => {
      const admin = mockAuthUser('admin', '12');

      const missingChain = { populate: jest.fn().mockReturnThis() };
      missingChain.populate
        .mockReturnValueOnce(missingChain)
        .mockResolvedValueOnce(null);
      jest.spyOn(Course, 'findById').mockReturnValueOnce(missingChain);

      const notFoundRes = await request(app)
        .get(`/api/courses/manage/${makeId('99')}`)
        .set('Cookie', [admin.cookie]);
      expect(notFoundRes.status).toBe(404);
      expect(notFoundRes.body.error.code).toBe('COURSE_NOT_FOUND');

      const badGet = await request(app)
        .get('/api/courses/manage/not-an-id')
        .set('Cookie', [admin.cookie]);
      expect(badGet.status).toBe(400);
      expect(badGet.body.error.code).toBe('VALIDATION_ERROR');

      const badPatch = await request(app)
        .patch('/api/courses/not-an-id')
        .set('Cookie', [admin.cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE)
        .send({ title: 'Valid Title' });
      expect(badPatch.status).toBe(400);
      expect(badPatch.body.error.code).toBe('VALIDATION_ERROR');

      const badDelete = await request(app)
        .delete('/api/courses/not-an-id')
        .set('Cookie', [admin.cookie, CSRF_COOKIE])
        .set('X-CSRF-Token', CSRF_VALUE);
      expect(badDelete.status).toBe(400);
      expect(badDelete.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
