import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { ROUTES } from '../constants/routes';
import { courseService } from '../services/courseService';
import { AdminDashboardPage } from '../pages/AdminDashboardPage';

const SAMPLE_COURSES = [
  {
    id: 'c1',
    title: 'MERN Stack Mastery',
    category: 'Web Development',
    level: 'Intermediate',
    totalLessons: 12,
    isPublished: true,
  },
  {
    id: 'c2',
    title: 'Docker & Kubernetes Draft',
    category: 'Cloud and DevOps',
    level: 'Advanced',
    totalLessons: 6,
    isPublished: false,
  },
];

const SAMPLE_CATEGORIES = [
  { id: 'cat-1', name: 'Web Development', slug: 'web-development', publishedCourseCount: 1 },
  { id: 'cat-2', name: 'Cloud and DevOps', slug: 'cloud-devops', publishedCourseCount: 0 },
];

function renderAdminDashboard(
  user = { id: 'adm-1', name: 'Admin User', role: 'admin' },
  useStrictMode = false
) {
  const authValue = {
    user,
    isAuthenticated: Boolean(user),
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    clearError: vi.fn(),
  };

  const tree = (
    <AuthContext.Provider value={authValue}>
      <MemoryRouter>
        <AdminDashboardPage />
      </MemoryRouter>
    </AuthContext.Provider>
  );

  return render(useStrictMode ? <StrictMode>{tree}</StrictMode> : tree);
}

describe('AdminDashboardPage Live Integration (Phase 10 Task 1)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('loads live course counts, published/draft counts, category & level breakdowns, and bounded labels', async () => {
    const managedSpy = vi
      .spyOn(courseService, 'getManagedCourses')
      .mockResolvedValueOnce({
        courses: SAMPLE_COURSES,
        pagination: { page: 1, limit: 50, totalItems: 65, totalPages: 2, hasNextPage: true },
      })
      .mockResolvedValueOnce({
        courses: [SAMPLE_COURSES[0]],
        pagination: { page: 1, limit: 1, totalItems: 40, totalPages: 40 },
      })
      .mockResolvedValueOnce({
        courses: [SAMPLE_COURSES[1]],
        pagination: { page: 1, limit: 1, totalItems: 25, totalPages: 25 },
      });
    const catSpy = vi
      .spyOn(courseService, 'getCategories')
      .mockResolvedValueOnce(SAMPLE_CATEGORIES);

    renderAdminDashboard();
    expect(screen.getByText('Loading admin catalog overview...')).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByText('MERN Stack Mastery')).toBeTruthy();
    });

    expect(managedSpy).toHaveBeenNthCalledWith(
      1,
      { page: 1, limit: 50, sort: 'newest' },
      expect.any(AbortSignal)
    );
    expect(managedSpy).toHaveBeenNthCalledWith(
      2,
      { page: 1, limit: 1, isPublished: true },
      expect.any(AbortSignal)
    );
    expect(managedSpy).toHaveBeenNthCalledWith(
      3,
      { page: 1, limit: 1, isPublished: false },
      expect.any(AbortSignal)
    );
    expect(catSpy).toHaveBeenCalledWith({ signal: expect.any(AbortSignal) });

    expect(screen.getByText('65')).toBeTruthy(); // Total Managed Courses
    expect(screen.getByText('40')).toBeTruthy(); // Published Courses
    expect(screen.getByText('25')).toBeTruthy(); // Draft Courses
    expect(screen.getByText('2')).toBeTruthy(); // Active Categories
    expect(screen.getByText('1 published')).toBeTruthy();
    expect(screen.getByText('0 published')).toBeTruthy();
    expect(screen.getByText('First 2 of 65 courses')).toBeTruthy();
    expect(screen.getByText('Showing newest 2 of 65 courses')).toBeTruthy();
    expect(screen.getByText('Docker & Kubernetes Draft')).toBeTruthy();
    expect(screen.getByText('Draft')).toBeTruthy();
    expect(
      screen.getByText(/User, enrollment, and revenue analytics are not exposed/i)
    ).toBeTruthy();

    const editLinks = screen.getAllByRole('link', { name: 'Edit' });
    expect(editLinks.map((a) => a.getAttribute('href'))).toEqual([
      '/manage/courses/c1/edit',
      '/manage/courses/c2/edit',
    ]);
  });

  it('renders honest empty state when zero managed courses exist', async () => {
    vi.spyOn(courseService, 'getManagedCourses').mockResolvedValue({
      courses: [],
      pagination: { page: 1, limit: 50, totalItems: 0, totalPages: 1, hasNextPage: false },
    });
    vi.spyOn(courseService, 'getCategories').mockResolvedValue([]);

    renderAdminDashboard();

    await waitFor(() => {
      expect(screen.getByText('No managed courses yet')).toBeTruthy();
    });
    expect(screen.getByRole('link', { name: 'Create Course' }).getAttribute('href')).toBe(
      ROUTES.MANAGE_COURSE_NEW
    );
  });

  it('handles API failure and retries without falling back to mock data', async () => {
    const managedSpy = vi
      .spyOn(courseService, 'getManagedCourses')
      .mockRejectedValueOnce({ status: 500, message: 'Admin catalog unavailable' })
      .mockResolvedValue({
        courses: [SAMPLE_COURSES[0]],
        pagination: { page: 1, limit: 50, totalItems: 1, totalPages: 1, hasNextPage: false },
      });
    vi.spyOn(courseService, 'getCategories').mockResolvedValue(SAMPLE_CATEGORIES);

    renderAdminDashboard();

    await waitFor(() => {
      expect(screen.getByText('Admin catalog unavailable')).toBeTruthy();
    });
    expect(screen.queryByText(/Mock Table/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));

    await waitFor(() => {
      expect(screen.getByText('MERN Stack Mastery')).toBeTruthy();
    });
    expect(managedSpy).toHaveBeenCalledTimes(6); // 3 initial + 3 retry
  });

  it('skips admin API requests for non-admin users (student & instructor)', () => {
    const managedSpy = vi.spyOn(courseService, 'getManagedCourses');
    const catSpy = vi.spyOn(courseService, 'getCategories');

    for (const role of ['student', 'instructor']) {
      renderAdminDashboard({ id: `${role}-1`, name: role, role });
      expect(screen.getByText('Administrator access required')).toBeTruthy();
      expect(managedSpy).not.toHaveBeenCalled();
      expect(catSpy).not.toHaveBeenCalled();
      cleanup();
    }
  });

  it('aborts in-flight requests on unmount and ignores stale responses in StrictMode', async () => {
    const signals = [];
    const resolvers = [];

    vi.spyOn(courseService, 'getManagedCourses').mockImplementation(
      (_params, signal) => {
        signals.push(signal);
        return new Promise((resolve) => {
          resolvers.push(resolve);
        });
      }
    );
    vi.spyOn(courseService, 'getCategories').mockImplementation(({ signal }) => {
      signals.push(signal);
      return new Promise((resolve) => {
        resolvers.push(resolve);
      });
    });

    const { unmount } = renderAdminDashboard(
      { id: 'adm-1', name: 'Admin', role: 'admin' },
      true
    );

    // First StrictMode mount (4 calls) aborted immediately
    expect(signals).toHaveLength(8);
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(true);
    expect(signals[2].aborted).toBe(true);
    expect(signals[3].aborted).toBe(true);

    // Resolve newer (mount 2: indices 4..7) first
    resolvers[4]({
      courses: [SAMPLE_COURSES[1]],
      pagination: { page: 1, limit: 50, totalItems: 1, totalPages: 1 },
    });
    resolvers[5]({ courses: [], pagination: { page: 1, limit: 1, totalItems: 0 } });
    resolvers[6]({ courses: [SAMPLE_COURSES[1]], pagination: { page: 1, limit: 1, totalItems: 1 } });
    resolvers[7]([]);

    await waitFor(() => {
      expect(screen.getByText('Docker & Kubernetes Draft')).toBeTruthy();
    });

    // Resolve stale (mount 1: indices 0..3) late -> must not overwrite
    resolvers[0]({
      courses: [SAMPLE_COURSES[0]],
      pagination: { page: 1, limit: 50, totalItems: 1, totalPages: 1 },
    });
    resolvers[1]({ courses: [SAMPLE_COURSES[0]], pagination: { page: 1, limit: 1, totalItems: 1 } });
    resolvers[2]({ courses: [], pagination: { page: 1, limit: 1, totalItems: 0 } });
    resolvers[3](SAMPLE_CATEGORIES);

    await waitFor(() => {
      expect(screen.getByText('Docker & Kubernetes Draft')).toBeTruthy();
    });
    expect(screen.queryByText('MERN Stack Mastery')).toBeNull();

    unmount();
    expect(signals[4].aborted).toBe(true);
    expect(signals[5].aborted).toBe(true);
    expect(signals[6].aborted).toBe(true);
    expect(signals[7].aborted).toBe(true);
  });
});
