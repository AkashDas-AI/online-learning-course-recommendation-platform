import crypto from 'node:crypto';
import env from '../config/env.js';
import ApiError from '../utils/ApiError.js';
import { clearCsrfCookie, setCsrfCookie } from '../utils/cookie.js';
import { logSecurityEvent } from '../utils/securityLogger.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const generateCsrfToken = () => crypto.randomBytes(32).toString('hex');

export const issueCsrfToken = (req, res) => {
  const existing = req.cookies?.[env.csrfCookieName];
  if (typeof existing === 'string' && existing.length >= 32) {
    return existing;
  }

  const token = generateCsrfToken();
  setCsrfCookie(res, token);
  return token;
};

export const rotateCsrfToken = (res) => {
  const token = generateCsrfToken();
  setCsrfCookie(res, token);
  return token;
};

export const clearCsrfToken = (res) => {
  clearCsrfCookie(res);
};

export const csrfProtection = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const cookieToken = req.cookies?.[env.csrfCookieName];
  const headerToken = req.get('x-csrf-token');

  if (
    typeof cookieToken !== 'string' ||
    typeof headerToken !== 'string' ||
    !cookieToken ||
    !headerToken
  ) {
    logSecurityEvent({
      event: 'AUTH_CSRF_REJECTED',
      outcome: 'blocked',
      ip: req.ip,
      userAgent: req.get('user-agent'),
      reason: 'Missing CSRF token',
    });
    return next(
      new ApiError(403, 'Invalid or missing CSRF token.', 'CSRF_TOKEN_INVALID')
    );
  }

  const cookieBuf = Buffer.from(cookieToken);
  const headerBuf = Buffer.from(headerToken);

  if (
    cookieBuf.length !== headerBuf.length ||
    !crypto.timingSafeEqual(cookieBuf, headerBuf)
  ) {
    logSecurityEvent({
      event: 'AUTH_CSRF_REJECTED',
      outcome: 'blocked',
      ip: req.ip,
      userAgent: req.get('user-agent'),
      reason: 'CSRF token mismatch',
    });
    return next(
      new ApiError(403, 'Invalid or missing CSRF token.', 'CSRF_TOKEN_INVALID')
    );
  }

  return next();
};
