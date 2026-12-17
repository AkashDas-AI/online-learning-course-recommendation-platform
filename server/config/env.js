import path from 'node:path';
import { isIP } from 'node:net';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.resolve(__dirname, '../.env') });
}

const VALID_NODE_ENVS = new Set(['development', 'production', 'test']);

const parseNodeEnv = (rawValue) => {
  const value = (rawValue || 'development').trim().toLowerCase();
  if (!VALID_NODE_ENVS.has(value)) {
    throw new Error(
      `Invalid NODE_ENV "${rawValue}". Expected one of: development, production, test.`
    );
  }
  return value;
};

const parsePort = (rawValue) => {
  if (rawValue === undefined || rawValue === '') {
    return 5000;
  }
  const parsed = Number(rawValue);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(
      `Invalid PORT "${rawValue}". Expected an integer between 1 and 65535.`
    );
  }
  return parsed;
};

const parseClientOrigins = (rawValue, nodeEnv) => {
  const defaultOrigins = nodeEnv === 'production' ? [] : ['http://localhost:5173'];
  const origins = rawValue
    ? rawValue
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    : defaultOrigins;

  if (origins.includes('*')) {
    throw new Error(
      'Invalid CLIENT_URL: wildcard "*" cannot be combined with credentialed CORS requests.'
    );
  }

  if (nodeEnv === 'production' && origins.length === 0) {
    throw new Error(
      'CLIENT_URL must be explicitly configured in production.'
    );
  }

  return Object.freeze(origins);
};

const parsePositiveInt = (rawValue, defaultValue, fieldName) => {
  if (rawValue === undefined || rawValue === '') {
    return defaultValue;
  }
  const parsed = Number(rawValue);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(
      `Invalid ${fieldName} "${rawValue}". Expected a positive integer.`
    );
  }
  return parsed;
};

const parseMongoUri = (rawValue, nodeEnv) => {
  const value = rawValue ? rawValue.trim() : '';

  if (!value) {
    if (nodeEnv === 'test') {
      return null;
    }
    throw new Error(`MONGODB_URI is required in ${nodeEnv} mode.`);
  }

  if (!value.startsWith('mongodb://') && !value.startsWith('mongodb+srv://')) {
    throw new Error(
      'Invalid MONGODB_URI format. Expected a mongodb:// or mongodb+srv:// connection string.'
    );
  }

  return value;
};

export const parseDnsServers = (rawValue) => {
  if (rawValue === undefined || rawValue === null) {
    return Object.freeze([]);
  }

  const trimmed = String(rawValue).trim();
  if (!trimmed) {
    return Object.freeze([]);
  }

  const entries = trimmed
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  for (const entry of entries) {
    if (isIP(entry) === 0) {
      throw new Error(
        `Invalid DNS_SERVERS entry "${entry}". Expected valid IPv4 or IPv6 addresses.`
      );
    }
  }

  return Object.freeze(entries);
};

const parseBoolean = (rawValue, defaultValue) => {
  if (rawValue === undefined || rawValue === '') {
    return defaultValue;
  }
  return String(rawValue).trim().toLowerCase() === 'true';
};

const parseJwtSecret = (rawValue, nodeEnv) => {
  const value = rawValue ? rawValue.trim() : '';
  if (!value) {
    if (nodeEnv === 'production') {
      throw new Error('JWT_SECRET is required in production mode.');
    }
    return nodeEnv === 'test'
      ? 'test-only-jwt-secret-do-not-use-in-production-32chars'
      : 'dev-only-jwt-secret-change-in-production-32chars';
  }
  if (nodeEnv === 'production' && value.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production.');
  }
  return value;
};

const parseCookieSameSite = (rawValue, cookieSecure) => {
  const value = (rawValue || 'lax').trim().toLowerCase();
  if (!['lax', 'strict', 'none'].includes(value)) {
    throw new Error(
      `Invalid COOKIE_SAME_SITE "${rawValue}". Expected lax, strict, or none.`
    );
  }
  if (value === 'none' && !cookieSecure) {
    throw new Error('COOKIE_SECURE must be true when COOKIE_SAME_SITE is none.');
  }
  return value;
};

const nodeEnv = parseNodeEnv(process.env.NODE_ENV);
const port = parsePort(process.env.PORT);
const clientOrigins = parseClientOrigins(process.env.CLIENT_URL, nodeEnv);
const rateLimitWindowMs = parsePositiveInt(
  process.env.RATE_LIMIT_WINDOW_MS,
  15 * 60 * 1000,
  'RATE_LIMIT_WINDOW_MS'
);
const rateLimitMax = parsePositiveInt(
  process.env.RATE_LIMIT_MAX_REQUESTS,
  nodeEnv === 'production' ? 100 : 200,
  'RATE_LIMIT_MAX_REQUESTS'
);
const mongodbUri = parseMongoUri(process.env.MONGODB_URI, nodeEnv);
const mongoServerSelectionTimeoutMs = parsePositiveInt(
  process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS,
  5000,
  'MONGODB_SERVER_SELECTION_TIMEOUT_MS'
);
const mongoSocketTimeoutMs = parsePositiveInt(
  process.env.MONGODB_SOCKET_TIMEOUT_MS,
  45000,
  'MONGODB_SOCKET_TIMEOUT_MS'
);
const dnsServers = parseDnsServers(process.env.DNS_SERVERS);
const jwtSecret = parseJwtSecret(process.env.JWT_SECRET, nodeEnv);
const jwtExpiresIn = (process.env.JWT_EXPIRES_IN || '7d').trim();
const bcryptSaltRounds = parsePositiveInt(
  process.env.BCRYPT_SALT_ROUNDS,
  nodeEnv === 'test' ? 4 : 12,
  'BCRYPT_SALT_ROUNDS'
);
const cookieName = (process.env.COOKIE_NAME || 'auth_token').trim();
const csrfCookieName = (process.env.CSRF_COOKIE_NAME || 'csrf_token').trim();
const cookieSecure = parseBoolean(
  process.env.COOKIE_SECURE,
  nodeEnv === 'production'
);
const cookieSameSite = parseCookieSameSite(
  process.env.COOKIE_SAME_SITE,
  cookieSecure
);
const cookieMaxAgeMs = parsePositiveInt(
  process.env.COOKIE_MAX_AGE_MS,
  7 * 24 * 60 * 60 * 1000,
  'COOKIE_MAX_AGE_MS'
);
const sessionIdleTimeoutMs = parsePositiveInt(
  process.env.SESSION_IDLE_TIMEOUT_MS,
  30 * 60 * 1000,
  'SESSION_IDLE_TIMEOUT_MS'
);
const loginRateLimitWindowMs = parsePositiveInt(
  process.env.LOGIN_RATE_LIMIT_WINDOW_MS,
  15 * 60 * 1000,
  'LOGIN_RATE_LIMIT_WINDOW_MS'
);
const loginRateLimitMaxAttempts = parsePositiveInt(
  process.env.LOGIN_RATE_LIMIT_MAX_ATTEMPTS,
  5,
  'LOGIN_RATE_LIMIT_MAX_ATTEMPTS'
);
const trustProxy = parseBoolean(process.env.TRUST_PROXY, false);
const policyVersion = (process.env.POLICY_VERSION || '2026-12-v1').trim();

export const env = Object.freeze({
  nodeEnv,
  port,
  clientOrigins,
  rateLimitWindowMs,
  rateLimitMax,
  mongodbUri,
  mongoServerSelectionTimeoutMs,
  mongoSocketTimeoutMs,
  dnsServers,
  jwtSecret,
  jwtExpiresIn,
  bcryptSaltRounds,
  cookieName,
  csrfCookieName,
  cookieSecure,
  cookieSameSite,
  cookieMaxAgeMs,
  sessionIdleTimeoutMs,
  loginRateLimitWindowMs,
  loginRateLimitMaxAttempts,
  trustProxy,
  policyVersion,
  isProduction: nodeEnv === 'production',
  isDevelopment: nodeEnv === 'development',
  isTest: nodeEnv === 'test',
});

export default env;
