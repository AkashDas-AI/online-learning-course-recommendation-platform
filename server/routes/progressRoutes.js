import { Router } from 'express';
import {
  completeLesson,
  getCourseProgress,
  listMyProgress,
} from '../controllers/progressController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';
import { csrfProtection } from '../middleware/csrfMiddleware.js';
import validateRequest from '../middleware/validateRequest.js';
import {
  completeLessonValidation,
  courseProgressParamValidation,
  listProgressQueryValidation,
} from '../validators/progressValidator.js';

const router = Router();

router.get(
  '/',
  protect,
  authorize('student'),
  listProgressQueryValidation,
  validateRequest,
  listMyProgress
);

router.get(
  '/:courseId',
  protect,
  authorize('student'),
  courseProgressParamValidation,
  validateRequest,
  getCourseProgress
);

router.post(
  '/:courseId/lessons/:lessonId/complete',
  csrfProtection,
  protect,
  authorize('student'),
  completeLessonValidation,
  validateRequest,
  completeLesson
);

export default router;
