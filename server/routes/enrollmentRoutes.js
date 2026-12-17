import { Router } from 'express';
import {
  createEnrollment,
  getMyEnrollmentById,
  listMyEnrollments,
} from '../controllers/enrollmentController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';
import { csrfProtection } from '../middleware/csrfMiddleware.js';
import validateRequest from '../middleware/validateRequest.js';
import {
  createEnrollmentValidation,
  enrollmentIdParamValidation,
  listEnrollmentsQueryValidation,
} from '../validators/enrollmentValidator.js';

const router = Router();

router.post(
  '/',
  csrfProtection,
  protect,
  authorize('student'),
  createEnrollmentValidation,
  validateRequest,
  createEnrollment
);

router.get(
  '/',
  protect,
  authorize('student'),
  listEnrollmentsQueryValidation,
  validateRequest,
  listMyEnrollments
);

router.get(
  '/:id',
  protect,
  authorize('student'),
  enrollmentIdParamValidation,
  validateRequest,
  getMyEnrollmentById
);

export default router;
