export const PASSWORD_MIN_LENGTH = 12;

export const COMMON_PASSWORD_BLOCKLIST = new Set([
  'password123!',
  'password1234!',
  'password@123',
  'password@1234',
  'admin@123456',
  'qwerty@12345',
  'welcome@1234',
  'letmein@1234',
  '1234567890aa!',
  'passw0rd!123',
  'changeme@123',
  'testuser@123',
]);

export const evaluatePasswordStrength = (password = '') => {
  const value = typeof password === 'string' ? password : '';
  const checks = {
    minLength: value.length >= PASSWORD_MIN_LENGTH,
    hasUpper: /[A-Z]/.test(value),
    hasLower: /[a-z]/.test(value),
    hasNumber: /\d/.test(value),
    hasSpecial: /[^A-Za-z0-9\s]/.test(value),
    notCommon: value.length === 0 || !COMMON_PASSWORD_BLOCKLIST.has(value.toLowerCase()),
  };

  const passedCount = [
    checks.minLength,
    checks.hasUpper,
    checks.hasLower,
    checks.hasNumber,
    checks.hasSpecial,
    value.length > 0 && checks.notCommon,
  ].filter(Boolean).length;

  const isValid =
    checks.minLength &&
    checks.hasUpper &&
    checks.hasLower &&
    checks.hasNumber &&
    checks.hasSpecial &&
    checks.notCommon;

  let label = 'Weak';
  if (isValid) {
    label = 'Strong';
  } else if (checks.minLength && passedCount >= 4 && checks.notCommon) {
    label = 'Medium';
  }

  return {
    checks,
    passedCount,
    label,
    isValid,
  };
};
