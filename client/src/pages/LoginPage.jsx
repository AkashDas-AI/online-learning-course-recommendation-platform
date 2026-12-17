import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { useAuth } from '../hooks/useAuth';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { PasswordInput } from '../components/common/PasswordInput';

const getSafeRedirectPath = (fromLocation, fallbackPath) => {
  const pathname = fromLocation?.pathname;
  if (
    typeof pathname === 'string' &&
    pathname.startsWith('/') &&
    !pathname.startsWith('//')
  ) {
    const search = typeof fromLocation.search === 'string' ? fromLocation.search : '';
    return `${pathname}${search}`;
  }
  return fallbackPath;
};

export function LoginPage() {
  const { login, isAuthenticated, isLoading, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      setPassword('');
    };
  }, []);

  const fallbackDestination =
    user?.role === 'admin' ? ROUTES.ADMIN_DASHBOARD : ROUTES.DASHBOARD;
  const destination = getSafeRedirectPath(
    location.state?.from,
    fallbackDestination
  );

  if (!isLoading && isAuthenticated) {
    return <Navigate to={destination} replace />;
  }

  const validate = () => {
    const errors = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = 'Email is required.';
    } else if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      errors.password = 'Password is required.';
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
      const loggedInUser = await login({
        email: email.trim(),
        password,
      });
      setPassword('');
      const redirectTo = getSafeRedirectPath(
        location.state?.from,
        loggedInUser?.role === 'admin'
          ? ROUTES.ADMIN_DASHBOARD
          : ROUTES.DASHBOARD
      );
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setApiError(err?.message || 'Unable to sign in. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-ink">Sign in to LearnPath</h1>
      <p className="mt-1 text-sm text-slate-600">
        Access your personalized recommendations and learning progress.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <Input
          id="login-email"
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
        <PasswordInput
          id="login-password"
          name="password"
          label="Password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          autoComplete="current-password"
          required
        />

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
          {isSubmitting ? 'Signing In...' : 'Sign In'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        New to LearnPath?{' '}
        <Link to={ROUTES.REGISTER} className="font-semibold text-brand-600 hover:text-brand-700">
          Create an account
        </Link>
      </p>
    </div>
  );
}
