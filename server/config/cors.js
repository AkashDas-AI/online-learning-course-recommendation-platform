import cors from 'cors';
import env from './env.js';

export const corsOptions = {
  origin(requestOrigin, callback) {
    if (!requestOrigin) {
      return callback(null, true);
    }

    if (env.clientOrigins.includes(requestOrigin)) {
      return callback(null, true);
    }

    return callback(new Error('Origin not allowed by CORS policy'), false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
};

export const corsMiddleware = cors(corsOptions);

export default corsMiddleware;
