import { Router } from 'express';
import authRoutes from './authRoutes.js';
import categoryRoutes from './categoryRoutes.js';
import courseRoutes from './courseRoutes.js';
import enrollmentRoutes from './enrollmentRoutes.js';
import healthRoutes from './healthRoutes.js';
import progressRoutes from './progressRoutes.js';
import recommendationRoutes from './recommendationRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/categories', categoryRoutes);
router.use('/courses', courseRoutes);
router.use('/enrollments', enrollmentRoutes);
router.use('/recommendations', recommendationRoutes);
router.use('/progress', progressRoutes);

export default router;
