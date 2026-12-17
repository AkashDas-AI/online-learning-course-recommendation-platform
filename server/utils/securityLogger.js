const REDACTED_KEYS = new Set([
  'password',
  'confirmpassword',
  'passwordhash',
  'token',
  'jwt',
  'cookie',
  'cookies',
  'authorization',
  'secret',
  'jwt_secret',
]);

export const redactSensitiveFields = (input) => {
  if (!input || typeof input !== 'object') {
    return input;
  }

  const sanitized = {};
  for (const [key, value] of Object.entries(input)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      sanitized[key] = '[REDACTED]';
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      sanitized[key] = redactSensitiveFields(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
};

/**
 * Structured security-event logger.
 * Writes sanitized JSON events to stdout/stderr; production deployments
 * should forward stdout/stderr to a centralized log sink.
 */
export const logSecurityEvent = ({
  event,
  outcome = 'info',
  userId = null,
  ip = null,
  userAgent = null,
  reason = null,
  ...extra
}) => {
  const payload = redactSensitiveFields({
    timestamp: new Date().toISOString(),
    category: 'SECURITY_EVENT',
    event,
    outcome,
    ...(userId ? { userId: String(userId) } : {}),
    ...(ip ? { ip } : {}),
    ...(userAgent ? { userAgent: String(userAgent).slice(0, 200) } : {}),
    ...(reason ? { reason } : {}),
    ...extra,
  });

  if (outcome === 'failure' || outcome === 'blocked') {
    console.warn(JSON.stringify(payload));
  } else {
    console.info(JSON.stringify(payload));
  }

  return payload;
};
