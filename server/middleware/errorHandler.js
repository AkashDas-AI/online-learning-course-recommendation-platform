import env from '../config/env.js';

export const errorHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_SERVER_ERROR';
  let message = err.message || 'Internal server error.';

  // Malformed JSON payload from express.json()
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Malformed JSON in request body.';
  } else if (err.message === 'Origin not allowed by CORS policy') {
    statusCode = 403;
    code = 'CORS_ORIGIN_DENIED';
    message = 'Origin not allowed by CORS policy.';
  } else if (statusCode >= 500 && env.isProduction) {
    message = 'Internal server error.';
  }

  const errorPayload = { code };
  if (err.details) {
    errorPayload.details = err.details;
  } else if (!env.isProduction && statusCode >= 500 && err.message) {
    errorPayload.details = err.message;
  }

  return res.status(statusCode).json({
    success: false,
    message,
    error: errorPayload,
  });
};

export default errorHandler;
