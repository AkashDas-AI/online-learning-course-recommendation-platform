import { Router } from 'express';
import {
  createCourse,
  deleteCourse,
  getManagedCourseById,
  getPublishedCourseById,
  listManagedCourses,
  listPublishedCourses,
  publishCourse,
  unpublishCourse,
  updateCourse,
} from '../controllers/courseController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';
import { csrfProtection } from '../middleware/csrfMiddleware.js';
import validateRequest from '../middleware/validateRequest.js';
import {
  courseIdParamValidation,
  createCourseValidation,
  listCoursesQueryValidation,
  manageCoursesQueryValidation,
  updateCourseValidation,
} from '../validators/courseValidator.js';

const router = Router();

// Public published course catalog
router.get('/', listCoursesQueryValidation, validateRequest, listPublishedCourses);

// Authenticated instructor/admin management routes (must precede /:id)
router.get(
  '/manage',
  protect,
  authorize('instructor', 'admin'),
  manageCoursesQueryValidation,
  validateRequest,
  listManagedCourses
);

router.get(
  '/manage/:id',
  protect,
  authorize('instructor', 'admin'),
  courseIdParamValidation,
  validateRequest,
  getManagedCourseById
);

router.post(
  '/',
  csrfProtection,
  protect,
  authorize('instructor', 'admin'),
  createCourseValidation,
  validateRequest,
  createCourse
);

router.patch(
  '/:id/publish',
  csrfProtection,
  protect,
  authorize('instructor', 'admin'),
  courseIdParamValidation,
  validateRequest,
  publishCourse
);

router.patch(
  '/:id/unpublish',
  csrfProtection,
  protect,
  authorize('instructor', 'admin'),
  courseIdParamValidation,
  validateRequest,
  unpublishCourse
);

router.patch(
  '/:id',
  csrfProtection,
  protect,
  authorize('instructor', 'admin'),
  courseIdParamValidation,
  updateCourseValidation,
  validateRequest,
  updateCourse
);

router.delete(
  '/:id',
  csrfProtection,
  protect,
  authorize('instructor', 'admin'),
  courseIdParamValidation,
  validateRequest,
  deleteCourse
);

// Public published course detail
router.get(
  '/:id',
  courseIdParamValidation,
  validateRequest,
  getPublishedCourseById
);

export default router;
