import { Router } from 'express';
import authRoutes from './authRoutes.js';
import courseRoutes from './courseRoutes.js';
import healthRoutes from './healthRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/courses', courseRoutes);

// Future phase route mounts:
// Phase 7: router.use('/enrollments', enrollmentRoutes);
// Phase 8: router.use('/recommendations', recommendationRoutes);
// Phase 9: router.use('/progress', progressRoutes);

export default router;
