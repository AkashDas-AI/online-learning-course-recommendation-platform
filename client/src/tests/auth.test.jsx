import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { useAuth } from '../hooks/useAuth';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { HomePage } from '../pages/HomePage';
import { ProtectedRoute } from '../routes/ProtectedRoute';
import { authService } from '../services/authService';
import { ROUTES } from '../constants/routes';

vi.mock('../services/authService', () => ({
  authService: {
    getCurrentUser: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  },
}));

function AuthStateProbe() {
  const { user, isAuthenticated, isLoading, error, role, login, register, logout } =
    useAuth();

  return (
    <div>
      <span data-testid="loading">{String(isLoading)}</span>
      <span data-testid="authenticated">{String(isAuthenticated)}</span>
      <span data-testid="role">{role}</span>
      <span data-testid="user-email">{user?.email || 'none'}</span>
      <span data-testid="error">{error || 'none'}</span>
      <button
        type="button"
        onClick={() => login({ email: 'a@b.com', password: 'Password1' }).catch(() => {})}
      >
        trigger-login
      </button>
      <button
        type="button"
        onClick={() =>
          register({ name: 'Akash', email: 'a@b.com', password: 'Password1' }).catch(
            () => {}
          )
        }
      >
        trigger-register
      </button>
      <button type="button" onClick={() => logout()}>
        trigger-logout
      </button>
    </div>
  );
}

function LocationProbe() {
  const location = useLocation();
  return (
    <div>
      <span data-testid="current-path">{location.pathname}</span>
      <span data-testid="from-path">{location.state?.from?.pathname || 'none'}</span>
    </div>
  );
}

describe('Frontend Authentication Integration', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  describe('AuthContext', () => {
    it('starts in loading state and restores authenticated session once', async () => {
      let resolveMe;
      authService.getCurrentUser.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveMe = resolve;
          })
      );

      render(
        <AuthProvider>
          <AuthStateProbe />
        </AuthProvider>
      );

      expect(screen.getByTestId('loading').textContent).toBe('true');
      expect(authService.getCurrentUser).toHaveBeenCalledTimes(1);

      resolveMe({
        id: '1',
        name: 'Akash Das',
        email: 'akash@example.com',
        role: 'student',
      });

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false');
      });
      expect(screen.getByTestId('authenticated').textContent).toBe('true');
      expect(screen.getByTestId('user-email').textContent).toBe('akash@example.com');
      expect(screen.getByTestId('role').textContent).toBe('student');
    });

    it('treats 401 from /api/auth/me as unauthenticated without error', async () => {
      authService.getCurrentUser.mockRejectedValue({
        status: 401,
        message: 'Authentication required.',
      });

      render(
        <AuthProvider>
          <AuthStateProbe />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false');
      });
      expect(screen.getByTestId('authenticated').textContent).toBe('false');
      expect(screen.getByTestId('error').textContent).toBe('none');
    });

    it('surfaces network errors during session restoration', async () => {
      authService.getCurrentUser.mockRejectedValue({
        status: null,
        message: 'Network Error',
      });

      render(
        <AuthProvider>
          <AuthStateProbe />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false');
      });
      expect(screen.getByTestId('authenticated').textContent).toBe('false');
      expect(screen.getByTestId('error').textContent).toBe('Network Error');
    });

    it('updates state on login/register and clears user reliably even if logout fails', async () => {
      authService.getCurrentUser.mockRejectedValue({ status: 401 });
      authService.login.mockResolvedValue({
        id: '2',
        name: 'Student User',
        email: 'student@example.com',
        role: 'student',
      });
      authService.logout.mockRejectedValue({
        status: 500,
        message: 'Server error',
      });

      render(
        <AuthProvider>
          <AuthStateProbe />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false');
      });

      fireEvent.click(screen.getByText('trigger-login'));
      await waitFor(() => {
        expect(screen.getByTestId('authenticated').textContent).toBe('true');
      });
      expect(screen.getByTestId('user-email').textContent).toBe('student@example.com');

      fireEvent.click(screen.getByText('trigger-logout'));
      await waitFor(() => {
        expect(screen.getByTestId('authenticated').textContent).toBe('false');
      });
      expect(screen.getByTestId('user-email').textContent).toBe('none');
    });
  });

  describe('LoginPage & RegisterPage', () => {
    it('validates login fields, displays API error, and redirects on success', async () => {
      authService.getCurrentUser.mockRejectedValue({ status: 401 });
      authService.login
        .mockRejectedValueOnce({ status: 401, message: 'Invalid email or password.' })
        .mockResolvedValueOnce({
          id: '1',
          name: 'Akash',
          email: 'akash@example.com',
          role: 'student',
        });

      render(
        <AuthProvider>
          <MemoryRouter initialEntries={[ROUTES.LOGIN]}>
            <Routes>
              <Route path={ROUTES.LOGIN} element={<LoginPage />} />
              <Route
                path={ROUTES.DASHBOARD}
                element={<div data-testid="dashboard-screen">Dashboard</div>}
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      );

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Sign In' })).toBeTruthy();
      });

      // Empty submit triggers client validation
      fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
      expect(screen.getByText('Email is required.')).toBeTruthy();
      expect(authService.login).not.toHaveBeenCalled();

      fireEvent.change(screen.getByLabelText('Email address'), {
        target: { value: 'akash@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Password'), {
        target: { value: 'WrongPass1' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

      await waitFor(() => {
        expect(screen.getByRole('alert').textContent).toBe(
          'Invalid email or password.'
        );
      });

      fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
      await waitFor(() => {
        expect(screen.getByTestId('dashboard-screen')).toBeTruthy();
      });
    });

    it('validates registration fields, password strength, confirmPassword, consent, and submits without role', async () => {
      authService.getCurrentUser.mockRejectedValue({ status: 401 });
      authService.register
        .mockRejectedValueOnce({
          status: 409,
          message: 'An account with this email already exists.',
        })
        .mockResolvedValueOnce({
          id: '3',
          name: 'Akash Das',
          email: 'akash@example.com',
          role: 'student',
        });

      render(
        <AuthProvider>
          <MemoryRouter initialEntries={[ROUTES.REGISTER]}>
            <Routes>
              <Route path={ROUTES.REGISTER} element={<RegisterPage />} />
              <Route
                path={ROUTES.DASHBOARD}
                element={<div data-testid="dashboard-screen">Dashboard</div>}
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      );

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Create Account' })).toBeTruthy();
      });

      fireEvent.change(screen.getByLabelText('Full name'), {
        target: { value: 'Akash Das' },
      });
      fireEvent.change(screen.getByLabelText('Email address'), {
        target: { value: 'akash@example.com' },
      });

      const passwordField = screen.getByLabelText('Password');
      const confirmField = screen.getByLabelText('Confirm password');

      // Show/hide toggle works and uses type="button"
      const toggleBtn = screen.getByRole('button', { name: 'Show Password' });
      expect(toggleBtn.getAttribute('type')).toBe('button');
      fireEvent.click(toggleBtn);
      expect(passwordField.getAttribute('type')).toBe('text');
      fireEvent.click(screen.getByRole('button', { name: 'Hide Password' }));
      expect(passwordField.getAttribute('type')).toBe('password');

      // Caps Lock warning
      fireEvent.keyUp(passwordField, {
        key: 'A',
        modifierCapsLock: true,
      });
      expect(screen.getByText('Caps Lock is on.')).toBeTruthy();

      // Weak password + mismatch + missing consent
      fireEvent.change(passwordField, { target: { value: 'weak' } });
      expect(screen.getByText('Weak')).toBeTruthy();
      fireEvent.change(confirmField, { target: { value: 'different' } });
      fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));

      expect(
        screen.getByText(
          'Password must be at least 12 characters and include uppercase, lowercase, a number, and a special character.'
        )
      ).toBeTruthy();
      expect(screen.getByText('Passwords do not match.')).toBeTruthy();
      expect(
        screen.getByText(
          'You must accept the Terms of Service and Privacy Policy.'
        )
      ).toBeTruthy();
      expect(authService.register).not.toHaveBeenCalled();

      // Strong password + matching confirm + checked consent
      fireEvent.change(passwordField, { target: { value: 'StrongPass#2026' } });
      expect(screen.getByText('Strong')).toBeTruthy();
      fireEvent.change(confirmField, { target: { value: 'StrongPass#2026' } });
      fireEvent.click(screen.getByRole('checkbox'));

      fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));

      await waitFor(() => {
        expect(screen.getByRole('alert').textContent).toBe(
          'An account with this email already exists.'
        );
      });
      expect(authService.register.mock.calls[0][0].role).toBeUndefined();
      expect(authService.register.mock.calls[0][0].acceptedTerms).toBe(true);

      fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
      await waitFor(() => {
        expect(screen.getByTestId('dashboard-screen')).toBeTruthy();
      });
    });
  });

  describe('ProtectedRoute & Regression', () => {
    it('shows loader while restoring session and redirects unauthenticated users with preserved destination', async () => {
      let rejectMe;
      authService.getCurrentUser.mockImplementation(
        () =>
          new Promise((_, reject) => {
            rejectMe = reject;
          })
      );

      render(
        <AuthProvider>
          <MemoryRouter initialEntries={[ROUTES.MY_COURSES]}>
            <Routes>
              <Route path={ROUTES.LOGIN} element={<LocationProbe />} />
              <Route element={<ProtectedRoute />}>
                <Route
                  path={ROUTES.MY_COURSES}
                  element={<div>Protected My Courses</div>}
                />
              </Route>
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      );

      expect(screen.getByText('Verifying your session...')).toBeTruthy();

      rejectMe({ status: 401 });
      await waitFor(() => {
        expect(screen.getByTestId('current-path').textContent).toBe(ROUTES.LOGIN);
      });
      expect(screen.getByTestId('from-path').textContent).toBe(ROUTES.MY_COURSES);
    });

    it('enforces allowedRoles on protected routes and renders HomePage cleanly', async () => {
      authService.getCurrentUser.mockResolvedValue({
        id: '4',
        name: 'Student',
        email: 'student@example.com',
        role: 'student',
      });

      render(
        <AuthProvider>
          <MemoryRouter initialEntries={[ROUTES.ADMIN_DASHBOARD]}>
            <Routes>
              <Route path={ROUTES.HOME} element={<HomePage />} />
              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route
                  path={ROUTES.ADMIN_DASHBOARD}
                  element={<div>Admin Panel</div>}
                />
              </Route>
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      );

      await waitFor(() => {
        expect(screen.getByText('Access Denied')).toBeTruthy();
      });

      cleanup();
      render(
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      );
      expect(
        screen.getByText('Learn Smarter with Personalized Course Recommendations')
      ).toBeTruthy();
    });
  });
});
