import express from 'express';
import cookieParser from 'cookie-parser';
import env from './config/env.js';
import corsMiddleware from './config/cors.js';
import helmetMiddleware from './middleware/security.js';
import apiRateLimiter from './middleware/rateLimiter.js';
import apiRouter from './routes/index.js';
import notFoundHandler from './middleware/notFound.js';
import errorHandler from './middleware/errorHandler.js';

const app = express();

if (env.trustProxy) {
  app.set('trust proxy', 1);
}

// 1. Security headers
app.use(helmetMiddleware);

// 2. CORS configuration
app.use(corsMiddleware);

// 3. Request body parsing
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// 4. Cookie parsing foundation
app.use(cookieParser());

// 5. General API rate limiting
app.use('/api', apiRateLimiter);

// 6. Centralized API routes
app.use('/api', apiRouter);

// 7. Unknown route handling (404)
app.use(notFoundHandler);

// 8. Centralized error handling
app.use(errorHandler);

export default app;
