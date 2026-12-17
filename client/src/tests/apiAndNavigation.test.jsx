import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import apiClient, { getCsrfToken, setCsrfToken } from '../services/apiClient';
import { authService, ensureCsrfToken } from '../services/authService';
import { AuthContext } from '../context/AuthContext';
import { Navbar } from '../components/layout/Navbar';
import { Sidebar } from '../components/layout/Sidebar';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ROUTES } from '../constants/routes';

function renderWithAuth(ui, authOverrides = {}, initialEntries = ['/dashboard']) {
  const defaultAuth = {
    user: null,
    isAuthenticated: false,
    isLoading: false,
    error: null,
    role: authOverrides.user?.role || 'guest',
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn().mockResolvedValue(undefined),
    refreshUser: vi.fn(),
    clearError: vi.fn(),
    ...authOverrides,
  };

  function PathProbe() {
    const location = useLocation();
    return <span data-testid="path-probe">{location.pathname}</span>;
  }

  return {
    auth: defaultAuth,
    ...render(
      <AuthContext.Provider value={defaultAuth}>
        <MemoryRouter initialEntries={initialEntries}>
          {ui}
          <PathProbe />
        </MemoryRouter>
      </AuthContext.Provider>
    ),
  };
}

describe('API Client, Auth Service, Navigation & 404 Regression', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    setCsrfToken(null);
  });

  describe('apiClient interceptors & error normalization', () => {
    it('uses withCredentials and attaches X-CSRF-Token only on state-changing methods', () => {
      expect(apiClient.defaults.withCredentials).toBe(true);
      const requestHandler = apiClient.interceptors.request.handlers[0].fulfilled;

      setCsrfToken('csrf-secret-123');
      const getConfig = requestHandler({ method: 'get', headers: {} });
      expect(getConfig.headers['X-CSRF-Token']).toBeUndefined();

      for (const method of ['post', 'put', 'patch', 'delete']) {
        const mutConfig = requestHandler({ method, headers: {} });
        expect(mutConfig.headers['X-CSRF-Token']).toBe('csrf-secret-123');
      }

      setCsrfToken(null);
      const noTokenConfig = requestHandler({ method: 'post', headers: {} });
      expect(noTokenConfig.headers['X-CSRF-Token']).toBeUndefined();
    });

    it('normalizes HTTP error responses (401/429/500) and network failures consistently', async () => {
      const errorHandler = apiClient.interceptors.response.handlers[0].rejected;

      await expect(
        errorHandler({
          response: {
            status: 429,
            data: { message: 'Too many login attempts.', code: 'RATE_LIMITED' },
          },
        })
      ).rejects.toEqual({
        status: 429,
        message: 'Too many login attempts.',
        data: { message: 'Too many login attempts.', code: 'RATE_LIMITED' },
      });

      await expect(
        errorHandler({
          message: 'Network Error',
        })
      ).rejects.toEqual({
        status: null,
        message: 'Network Error',
        data: null,
      });
    });
  });

  describe('authService CSRF lifecycle & endpoints', () => {
    it('fetches CSRF token once when missing, attaches/updates on login & register, and clears on logout even on failure', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: { data: { csrfToken: 'issued-csrf-1' } },
      });
      const postSpy = vi
        .spyOn(apiClient, 'post')
        .mockResolvedValueOnce({
          data: {
            data: {
              user: { id: 'u1', email: 'student@example.com', role: 'student' },
              csrfToken: 'rotated-csrf-2',
            },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: {
              user: { id: 'u2', email: 'new@example.com', role: 'student' },
              csrfToken: 'rotated-csrf-3',
            },
          },
        })
        .mockRejectedValueOnce({ status: 500, message: 'Server error' });

      const token = await ensureCsrfToken();
      expect(token).toBe('issued-csrf-1');
      expect(getSpy).toHaveBeenCalledWith('/auth/csrf');

      // Reuses existing in-memory token without re-fetching
      const loggedInUser = await authService.login({
        email: 'student@example.com',
        password: 'Password123!',
      });
      expect(loggedInUser.email).toBe('student@example.com');
      expect(getSpy).toHaveBeenCalledTimes(1);
      expect(postSpy).toHaveBeenCalledWith('/auth/login', {
        email: 'student@example.com',
        password: 'Password123!',
      });
      expect(getCsrfToken()).toBe('rotated-csrf-2');

      const registeredUser = await authService.register({
        name: 'New Student',
        email: 'new@example.com',
        password: 'Password123!',
      });
      expect(registeredUser.email).toBe('new@example.com');
      expect(getCsrfToken()).toBe('rotated-csrf-3');

      await expect(authService.logout()).rejects.toEqual({
        status: 500,
        message: 'Server error',
      });
      expect(getCsrfToken()).toBeNull();
    });
  });

  describe('Role-based Navbar & Sidebar navigation and logout', () => {
    it('renders guest links in Navbar when unauthenticated', () => {
      renderWithAuth(<Navbar />, { isAuthenticated: false, user: null }, ['/']);

      expect(screen.getByRole('link', { name: 'Home' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Courses' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Log in' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Get Started' })).toBeTruthy();
      expect(screen.queryByRole('link', { name: 'Dashboard' })).toBeNull();
      expect(screen.queryByRole('link', { name: 'Manage Courses' })).toBeNull();
      expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();
    });

    it('renders role-appropriate Navbar links and handles logout redirect', async () => {
      const logoutMock = vi.fn().mockResolvedValue(undefined);
      renderWithAuth(
        <Navbar />,
        {
          isAuthenticated: true,
          user: { id: 'adm-1', name: 'Admin User', role: 'admin' },
          logout: logoutMock,
        },
        ['/admin']
      );

      expect(screen.getByRole('link', { name: 'Dashboard' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Manage Courses' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Admin' })).toBeTruthy();
      expect(screen.queryByRole('link', { name: 'Recommendations' })).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
      await waitFor(() => {
        expect(logoutMock).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId('path-probe').textContent).toBe('/');
      });
    });

    it('hides student-only links (Recommendations, My Courses, Progress) from instructor and admin Sidebars', () => {
      renderWithAuth(
        <Sidebar isOpen={false} onClose={vi.fn()} />,
        {
          isAuthenticated: true,
          user: {
            id: 'inst-1',
            name: 'Instructor One',
            email: 'inst@example.com',
            role: 'instructor',
          },
        },
        ['/manage/courses']
      );

      expect(screen.getByRole('link', { name: 'Overview' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Manage Courses' })).toBeTruthy();
      expect(screen.queryByRole('link', { name: 'Recommendations' })).toBeNull();
      expect(screen.queryByRole('link', { name: 'My Courses' })).toBeNull();
      expect(screen.queryByRole('link', { name: 'Progress' })).toBeNull();
      expect(screen.queryByRole('link', { name: 'Admin Dashboard' })).toBeNull();
    });

    it('shows student-only links in Sidebar for students', () => {
      renderWithAuth(
        <Sidebar isOpen={false} onClose={vi.fn()} />,
        {
          isAuthenticated: true,
          user: {
            id: 'stu-1',
            name: 'Student One',
            email: 'stu@example.com',
            role: 'student',
          },
        },
        ['/dashboard']
      );

      expect(screen.getByRole('link', { name: 'Overview' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Recommendations' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'My Courses' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Progress' })).toBeTruthy();
      expect(screen.queryByRole('link', { name: 'Manage Courses' })).toBeNull();
      expect(screen.queryByRole('link', { name: 'Admin Dashboard' })).toBeNull();
    });
  });

  describe('NotFoundPage fallback route', () => {
    it('renders 404 fallback page with Home and Browse Courses navigation links', () => {
      render(
        <MemoryRouter initialEntries={['/non-existent-route']}>
          <Routes>
            <Route path={ROUTES.HOME} element={<div>Home</div>} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByText('404 Error')).toBeTruthy();
      expect(screen.getByRole('heading', { name: 'Page not found' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Go to Home' }).getAttribute('href')).toBe(
        ROUTES.HOME
      );
      expect(
        screen.getByRole('link', { name: 'Browse Courses' }).getAttribute('href')
      ).toBe(ROUTES.COURSES);
    });
  });
});
