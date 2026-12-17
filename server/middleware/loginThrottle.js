import env from '../config/env.js';
import ApiError from '../utils/ApiError.js';
import { logSecurityEvent } from '../utils/securityLogger.js';

/**
 * In-memory failed-login tracker keyed by IP and normalized email.
 * Suitable for single-instance deployments; multi-instance production
 * deployments require a shared store (e.g., Redis).
 */
export const createLoginAttemptTracker = ({
  windowMs = env.loginRateLimitWindowMs,
  maxAttempts = env.loginRateLimitMaxAttempts,
  delayBaseMs = env.isTest ? 0 : 250,
  maxDelayMs = 2000,
} = {}) => {
  const attempts = new Map();

  const pruneExpired = (now) => {
    for (const [key, entry] of attempts.entries()) {
      if (now >= entry.resetAt) {
        attempts.delete(key);
      }
    }
  };

  const getKeys = (req) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const rawEmail =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const keys = [`ip:${ip}`];
    if (rawEmail) {
      keys.push(`acct:${rawEmail}`);
      keys.push(`pair:${ip}:${rawEmail}`);
    }
    return { keys, ip };
  };

  const getMaxCount = (keys, now) => {
    let maxCount = 0;
    let earliestReset = now + windowMs;
    for (const key of keys) {
      const entry = attempts.get(key);
      if (entry && now < entry.resetAt) {
        if (entry.count > maxCount) {
          maxCount = entry.count;
        }
        if (entry.resetAt < earliestReset) {
          earliestReset = entry.resetAt;
        }
      }
    }
    return { maxCount, earliestReset };
  };

  const recordFailure = (req) => {
    const now = Date.now();
    pruneExpired(now);
    const { keys } = getKeys(req);
    for (const key of keys) {
      const current = attempts.get(key);
      if (!current || now >= current.resetAt) {
        attempts.set(key, { count: 1, resetAt: now + windowMs });
      } else {
        current.count += 1;
      }
    }
  };

  const clearAccountFailures = (req) => {
    const { keys } = getKeys(req);
    for (const key of keys) {
      if (!key.startsWith('ip:')) {
        attempts.delete(key);
      }
    }
  };

  const middleware = async (req, res, next) => {
    const now = Date.now();
    pruneExpired(now);
    const { keys, ip } = getKeys(req);
    const { maxCount, earliestReset } = getMaxCount(keys, now);

    if (maxCount >= maxAttempts) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((earliestReset - now) / 1000)
      );
      res.set('Retry-After', String(retryAfterSeconds));
      logSecurityEvent({
        event: 'AUTH_LOGIN_THROTTLED',
        outcome: 'blocked',
        ip,
        userAgent: req.get('user-agent'),
        reason: 'Exceeded failed-login attempt threshold',
      });
      return next(
        new ApiError(
          429,
          'Too many failed login attempts. Please try again later.',
          'LOGIN_THROTTLED'
        )
      );
    }

    if (maxCount > 0 && delayBaseMs > 0) {
      const delay = Math.min(maxDelayMs, maxCount * delayBaseMs);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    res.locals.loginAttemptTracker = {
      recordFailure: () => recordFailure(req),
      clearFailures: () => clearAccountFailures(req),
    };

    return next();
  };

  return {
    middleware,
    recordFailure,
    clearAccountFailures,
    resetAll: () => attempts.clear(),
  };
};

export const defaultLoginTracker = createLoginAttemptTracker();
export const loginThrottleMiddleware = defaultLoginTracker.middleware;
