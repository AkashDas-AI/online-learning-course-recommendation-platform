import { Router } from 'express';
import authRoutes from './authRoutes.js';
import healthRoutes from './healthRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);

// Future phase route mounts:
// Phase 6: router.use('/courses', courseRoutes);
// Phase 7: router.use('/enrollments', enrollmentRoutes);
// Phase 8: router.use('/recommendations', recommendationRoutes);
// Phase 9: router.use('/progress', progressRoutes);

export default router;
