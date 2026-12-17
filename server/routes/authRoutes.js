import { Router } from 'express';
import { login, logout, register } from '../controllers/authController.js';
import validateRequest from '../middleware/validateRequest.js';
import {
  loginValidation,
  registerValidation,
} from '../validators/authValidator.js';

const router = Router();

router.post('/register', registerValidation, validateRequest, register);
router.post('/login', loginValidation, validateRequest, login);
router.post('/logout', logout);

export default router;
