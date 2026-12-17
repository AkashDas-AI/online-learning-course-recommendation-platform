import env from '../config/env.js';
import {
  clearCsrfToken,
  issueCsrfToken,
  rotateCsrfToken,
} from '../middleware/csrfMiddleware.js';
import {
  loginUser,
  registerUser,
  revokeUserSessions,
} from '../services/authService.js';
import ApiError from '../utils/ApiError.js';
import { clearAuthCookie, setAuthCookie } from '../utils/cookie.js';
import { logSecurityEvent } from '../utils/securityLogger.js';
import { verifyAuthToken } from '../utils/token.js';

export const getCsrfToken = (req, res) => {
  const csrfToken = issueCsrfToken(req, res);

  return res.status(200).json({
    success: true,
    message: 'CSRF token issued.',
    data: { csrfToken },
  });
};

export const register = async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      skillLevel,
      interests,
      acceptedTerms,
    } = req.body;
    const { user, token } = await registerUser({
      name,
      email,
      password,
      skillLevel,
      interests,
      acceptedTerms,
    });

    setAuthCookie(res, token);
    const csrfToken = rotateCsrfToken(res);

    logSecurityEvent({
      event: 'AUTH_REGISTER_SUCCESS',
      outcome: 'success',
      userId: user.id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });

    return res.status(201).json({
      success: true,
      message: 'Registration successful.',
      data: { user, csrfToken },
    });
  } catch (error) {
    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const { user, token } = await loginUser({ email, password });

    res.locals.loginAttemptTracker?.clearFailures();
    setAuthCookie(res, token);
    const csrfToken = rotateCsrfToken(res);

    logSecurityEvent({
      event: 'AUTH_LOGIN_SUCCESS',
      outcome: 'success',
      userId: user.id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: { user, csrfToken },
    });
  } catch (error) {
    if (error?.statusCode === 401) {
      res.locals.loginAttemptTracker?.recordFailure();
      logSecurityEvent({
        event: 'AUTH_LOGIN_FAILURE',
        outcome: 'failure',
        ip: req.ip,
        userAgent: req.get('user-agent'),
        reason: 'Invalid credentials',
      });
    }
    return next(error);
  }
};

export const logout = async (req, res) => {
  const cookieToken = req.cookies?.[env.cookieName];
  let userId = null;

  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    try {
      const decoded = verifyAuthToken(cookieToken.trim());
      if (decoded?.sub) {
        userId = decoded.sub;
        await revokeUserSessions(decoded.sub);
        logSecurityEvent({
          event: 'AUTH_SESSION_REVOKED',
          outcome: 'success',
          userId,
          ip: req.ip,
          userAgent: req.get('user-agent'),
          reason: 'User logout (all sessions revoked)',
        });
      }
    } catch {
      // Token may already be expired or invalid; still clear cookies cleanly
    }
  }

  clearAuthCookie(res);
  clearCsrfToken(res);

  logSecurityEvent({
    event: 'AUTH_LOGOUT',
    outcome: 'success',
    userId,
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });

  return res.status(200).json({
    success: true,
    message: 'Logout successful.',
    data: null,
  });
};

export const getCurrentUser = (req, res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required.', 'UNAUTHORIZED'));
  }

  return res.status(200).json({
    success: true,
    message: 'Authenticated user retrieved.',
    data: { user: req.user },
  });
};
