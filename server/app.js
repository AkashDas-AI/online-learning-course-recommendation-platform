import express from 'express';
import corsMiddleware from './config/cors.js';

const app = express();

// Foundational CORS & body-parsing middleware
app.use(corsMiddleware);
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Phase 3 Task 2 extension point: security middleware (Helmet, rate limit, cookie-parser)

// Phase 3 Task 2+ extension point: API routes (/api/...)

// Phase 3 Task 2 extension point: 404 & centralized error-handling middleware

export default app;
