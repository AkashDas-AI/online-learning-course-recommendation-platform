import mongoose from 'mongoose';
import env from '../config/env.js';
import { getAuthenticatedUserById } from '../services/authService.js';
import ApiError from '../utils/ApiError.js';
import { logSecurityEvent } from '../utils/securityLogger.js';
import { verifyAuthToken } from '../utils/token.js';

export const ALLOWED_ROLES = Object.freeze(['student', 'instructor', 'admin']);
const ALLOWED_ROLE_SET = new Set(ALLOWED_ROLES);

const extractTokenFromRequest = (req) => {
  const cookieToken = req.cookies?.[env.cookieName];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken.trim();
  }

  const authHeader = req.headers?.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken) {
      return bearerToken;
    }
  }

  return null;
};

export const protect = async (req, res, next) => {
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    Pragma: 'no-cache',
    Expires: '0',
  });

  try {
    const token = extractTokenFromRequest(req);
    if (!token) {
      return next(new ApiError(401, 'Authentication required.', 'UNAUTHORIZED'));
    }

    let decoded;
    try {
      decoded = verifyAuthToken(token);
    } catch {
      return next(
        new ApiError(
          401,
          'Invalid or expired authentication token.',
          'UNAUTHORIZED'
        )
      );
    }

    if (
      !decoded ||
      typeof decoded !== 'object' ||
      typeof decoded.sub !== 'string' ||
      !mongoose.Types.ObjectId.isValid(decoded.sub) ||
      typeof decoded.role !== 'string' ||
      !ALLOWED_ROLE_SET.has(decoded.role)
    ) {
      return next(
        new ApiError(
          401,
          'Invalid or expired authentication token.',
          'UNAUTHORIZED'
        )
      );
    }

    const tokenVersion = typeof decoded.tv === 'number' ? decoded.tv : 0;

    try {
      const trustedUser = await getAuthenticatedUserById(
        decoded.sub,
        tokenVersion
      );
      req.user = trustedUser;
      return next();
    } catch (authError) {
      if (authError?.message === 'Session has been revoked.') {
        logSecurityEvent({
          event: 'AUTH_SESSION_REVOKED_REJECTED',
          outcome: 'blocked',
          userId: decoded.sub,
          ip: req.ip,
          userAgent: req.get('user-agent'),
          reason: 'Token version mismatch',
        });
      }
      return next(authError);
    }
  } catch (error) {
    return next(error);
  }
};

export const authorize = (...allowedRoles) => {
  if (allowedRoles.length === 0) {
    throw new Error(
      'authorize middleware requires at least one permitted role.'
    );
  }

  for (const role of allowedRoles) {
    if (typeof role !== 'string' || !ALLOWED_ROLE_SET.has(role)) {
      throw new Error(
        `Invalid role "${role}" passed to authorize middleware. Allowed roles: ${ALLOWED_ROLES.join(', ')}.`
      );
    }
  }

  const permittedSet = new Set(allowedRoles);

  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.', 'UNAUTHORIZED'));
    }

    if (!permittedSet.has(req.user.role)) {
      return next(
        new ApiError(
          403,
          'You do not have permission to access this resource.',
          'FORBIDDEN'
        )
      );
    }

    return next();
  };
};
