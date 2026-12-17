import env from '../config/env.js';

export const getAuthCookieOptions = () => ({
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: env.cookieSameSite,
  path: '/',
  maxAge: env.cookieMaxAgeMs,
});

export const setAuthCookie = (res, token) => {
  res.cookie(env.cookieName, token, getAuthCookieOptions());
};

export const clearAuthCookie = (res) => {
  res.clearCookie(env.cookieName, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
  });
};

export const getCsrfCookieOptions = () => ({
  httpOnly: false,
  secure: env.cookieSecure,
  sameSite: env.cookieSameSite,
  path: '/',
  maxAge: env.cookieMaxAgeMs,
});

export const setCsrfCookie = (res, token) => {
  res.cookie(env.csrfCookieName, token, getCsrfCookieOptions());
};

export const clearCsrfCookie = (res) => {
  res.clearCookie(env.csrfCookieName, {
    httpOnly: false,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
  });
};
