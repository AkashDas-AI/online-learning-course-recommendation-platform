import { Router } from 'express';
import { getPersonalizedRecommendations } from '../controllers/recommendationController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';
import validateRequest from '../middleware/validateRequest.js';
import { getRecommendationsQueryValidation } from '../validators/recommendationValidator.js';

const router = Router();

router.get(
  '/',
  protect,
  authorize('student'),
  getRecommendationsQueryValidation,
  validateRequest,
  getPersonalizedRecommendations
);

export default router;
