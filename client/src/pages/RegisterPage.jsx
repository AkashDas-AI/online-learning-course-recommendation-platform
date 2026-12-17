import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { useAuth } from '../hooks/useAuth';
import { evaluatePasswordStrength } from '../utils/passwordStrength';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { PasswordInput } from '../components/common/PasswordInput';

const STRENGTH_BAR_STYLES = {
  Weak: 'w-1/3 bg-rose-500',
  Medium: 'w-2/3 bg-amber-500',
  Strong: 'w-full bg-sage-600',
};

const STRENGTH_TEXT_STYLES = {
  Weak: 'text-rose-700',
  Medium: 'text-amber-700',
  Strong: 'text-sage-700',
};

export function RegisterPage() {
  const { register, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [skillLevel, setSkillLevel] = useState('Beginner');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const strength = useMemo(
    () => evaluatePasswordStrength(password),
    [password]
  );

  useEffect(() => {
    return () => {
      setPassword('');
      setConfirmPassword('');
    };
  }, []);

  if (!isLoading && isAuthenticated) {
    return <Navigate to={ROUTES.DASHBOARD} replace />;
  }

  const validate = () => {
    const errors = {};
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || trimmedName.length < 2 || trimmedName.length > 80) {
      errors.name = 'Name must be between 2 and 80 characters.';
    }
    if (!trimmedEmail) {
      errors.email = 'Email is required.';
    } else if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!strength.checks.notCommon) {
      errors.password = 'This password is too common. Choose a stronger password.';
    } else if (!strength.isValid) {
      errors.password =
        'Password must be at least 12 characters and include uppercase, lowercase, a number, and a special character.';
    }
    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.';
    } else if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    if (!acceptedTerms) {
      errors.acceptedTerms =
        'You must accept the Terms of Service and Privacy Policy.';
    }
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const errors = validate();
    setFieldErrors(errors);
    setApiError('');
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        confirmPassword,
        skillLevel,
        acceptedTerms,
      });
      setPassword('');
      setConfirmPassword('');
      navigate(ROUTES.DASHBOARD, { replace: true });
    } catch (err) {
      const details = err?.data?.error?.details;
      if (Array.isArray(details) && details.length > 0) {
        const mapped = {};
        for (const item of details) {
          if (item.field && !mapped[item.field]) {
            mapped[item.field] = item.message;
          }
        }
        setFieldErrors(mapped);
      }
      setApiError(err?.message || 'Unable to create account. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const requirements = [
    { key: 'minLength', label: 'At least 12 characters', met: strength.checks.minLength },
    { key: 'hasUpper', label: 'At least one uppercase letter (A-Z)', met: strength.checks.hasUpper },
    { key: 'hasLower', label: 'At least one lowercase letter (a-z)', met: strength.checks.hasLower },
    { key: 'hasNumber', label: 'At least one number (0-9)', met: strength.checks.hasNumber },
    { key: 'hasSpecial', label: 'At least one special character (!@#$...)', met: strength.checks.hasSpecial },
    { key: 'notCommon', label: 'Not a commonly used password', met: password.length > 0 && strength.checks.notCommon },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold text-ink">Create your account</h1>
      <p className="mt-1 text-sm text-slate-600">
        Set your learning profile to receive tailored course recommendations.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <Input
          id="register-name"
          name="name"
          type="text"
          label="Full name"
          placeholder="Akash Das"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={fieldErrors.name}
          autoComplete="name"
          required
        />
        <Input
          id="register-email"
          name="email"
          type="email"
          label="Email address"
          placeholder="student@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
          autoComplete="email"
          required
        />

        <div className="space-y-2">
          <PasswordInput
            id="register-password"
            name="password"
            label="Password"
            placeholder="Minimum 12 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            autoComplete="new-password"
            required
          />

          {password && (
            <div className="rounded-xl border border-stone-200/80 bg-surfaceMuted/50 p-3 text-xs">
              <div className="flex items-center justify-between font-medium">
                <span className="text-slate-600">Password strength:</span>
                <span
                  aria-live="polite"
                  className={`font-semibold ${STRENGTH_TEXT_STYLES[strength.label]}`}
                >
                  {strength.label}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                <div
                  className={`h-full rounded-full transition-all ${STRENGTH_BAR_STYLES[strength.label]}`}
                />
              </div>
              <ul className="mt-2.5 space-y-1" aria-label="Password requirements">
                {requirements.map((req) => (
                  <li
                    key={req.key}
                    className={`flex items-center gap-1.5 ${
                      req.met ? 'text-sage-700' : 'text-slate-500'
                    }`}
                  >
                    <span aria-hidden="true">{req.met ? '✓' : '○'}</span>
                    <span>{req.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <PasswordInput
          id="register-confirm-password"
          name="confirmPassword"
          label="Confirm password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={fieldErrors.confirmPassword}
          autoComplete="new-password"
          required
        />

        <div>
          <label
            htmlFor="register-skill-level"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Current Skill Level
          </label>
          <select
            id="register-skill-level"
            value={skillLevel}
            onChange={(e) => setSkillLevel(e.target.value)}
            className="w-full rounded-xl border border-stone-300 bg-surface px-3 py-2 text-sm text-ink shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
        </div>

        <div>
          <label className="flex items-start gap-2.5 text-xs text-slate-600">
            <input
              id="register-terms"
              name="acceptedTerms"
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-stone-300 text-brand-600 focus:ring-brand-500"
            />
            <span>
              I accept the <strong>Terms of Service</strong> and{' '}
              <strong>Privacy Policy</strong> (policy version 2026-12-v1).
            </span>
          </label>
          {fieldErrors.acceptedTerms && (
            <p
              role="alert"
              aria-live="polite"
              className="mt-1 text-xs text-rose-600"
            >
              {fieldErrors.acceptedTerms}
            </p>
          )}
        </div>

        {apiError && (
          <div
            role="alert"
            aria-live="polite"
            className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700"
          >
            {apiError}
          </div>
        )}

        <Button type="submit" className="w-full" isLoading={isSubmitting}>
          {isSubmitting ? 'Creating Account...' : 'Create Account'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link to={ROUTES.LOGIN} className="font-semibold text-brand-600 hover:text-brand-700">
          Sign in
        </Link>
      </p>
    </div>
  );
}
