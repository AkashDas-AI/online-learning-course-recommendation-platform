import { Router } from 'express';
import {
  getCsrfToken,
  getCurrentUser,
  login,
  logout,
  register,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import noStoreHeaders from '../middleware/cacheControl.js';
import { csrfProtection } from '../middleware/csrfMiddleware.js';
import { loginThrottleMiddleware } from '../middleware/loginThrottle.js';
import validateRequest from '../middleware/validateRequest.js';
import {
  loginValidation,
  registerValidation,
} from '../validators/authValidator.js';

const router = Router();

router.use(noStoreHeaders);

router.get('/csrf', getCsrfToken);
router.post('/register', csrfProtection, registerValidation, validateRequest, register);
router.post(
  '/login',
  csrfProtection,
  loginThrottleMiddleware,
  loginValidation,
  validateRequest,
  login
);
router.post('/logout', csrfProtection, logout);
router.get('/me', protect, getCurrentUser);

export default router;
