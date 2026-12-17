import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { AuthContext } from '../context/AuthContext';
import { enrollmentService } from '../services/enrollmentService';
import { ProtectedRoute } from '../routes/ProtectedRoute';
import { Sidebar } from '../components/layout/Sidebar';
import { MyCoursesPage } from '../pages/MyCoursesPage';

const SAMPLE_ENROLLMENTS = [
  {
    id: 'enr-1',
    courseId: 'c-1',
    status: 'active',
    progressPercentage: 100, // Authoritative status must stay Active
    enrolledAt: '2026-12-10T10:00:00.000Z',
    course: {
      id: 'c-1',
      title: 'Full-Stack MERN',
      description: 'End-to-end React and Express.',
      category: 'Web Development',
      instructor: 'Ananya Sen',
      level: 'Intermediate',
      isPublished: true,
    },
  },
  {
    id: 'enr-2',
    courseId: 'c-2',
    status: 'completed',
    progressPercentage: 100,
    enrolledAt: '2026-12-05T10:00:00.000Z',
    course: {
      id: 'c-2',
      title: 'Database Design',
      description: 'MongoDB indexing and modeling.',
      category: 'Data',
      instructor: 'Rohan Das',
      level: 'Beginner',
      isPublished: true,
    },
  },
  {
    id: 'enr-3',
    courseId: 'c-3',
    status: 'dropped',
    progressPercentage: 20,
    enrolledAt: '2026-12-01T10:00:00.000Z',
    course: null, // Defensive unavailable course handling
  },
];

function renderMyCourses(initialEntries = [ROUTES.MY_COURSES]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path={ROUTES.MY_COURSES} element={<MyCoursesPage />} />
        <Route path={ROUTES.COURSES} element={<div>Catalog Page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('MyCoursesPage Integration (Phase 7 Task 3)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders loading, authoritative status badges, defensive unavailable course, and status filters with pagination', async () => {
    const spy = vi
      .spyOn(enrollmentService, 'getMyEnrollments')
      .mockResolvedValueOnce({
        enrollments: SAMPLE_ENROLLMENTS,
        pagination: {
          page: 1,
          limit: 12,
          totalItems: 15,
          totalPages: 2,
          hasNextPage: true,
          hasPrevPage: false,
        },
      })
      .mockResolvedValueOnce({
        enrollments: [SAMPLE_ENROLLMENTS[0]],
        pagination: {
          page: 2,
          limit: 12,
          totalItems: 15,
          totalPages: 2,
          hasNextPage: false,
          hasPrevPage: true,
        },
      })
      .mockResolvedValueOnce({
        enrollments: [],
        pagination: {
          page: 1,
          limit: 12,
          totalItems: 0,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      });

    renderMyCourses();

    expect(screen.getByText('Loading your courses...')).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByText('Full-Stack MERN')).toBeTruthy();
    });

    // Authoritative status badges (including active with 100% progress)
    expect(screen.getAllByText('Active').length).toBeGreaterThanOrEqual(2); // tab + badge
    expect(screen.getAllByText('Completed').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Dropped').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Unavailable Course')).toBeTruthy();
    expect(screen.getByText('Course currently unavailable')).toBeTruthy();
    expect(screen.getAllByRole('link', { name: 'View Course' })[0].getAttribute('href')).toBe(
      '/courses/c-1'
    );

    // Pagination Next keeps filter
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => {
      expect(spy).toHaveBeenNthCalledWith(
        2,
        { status: undefined, page: 2, limit: 12 },
        expect.anything()
      );
    });

    // Switching status resets page to 1 and passes status query
    fireEvent.click(screen.getByRole('tab', { name: 'Dropped' }));
    await waitFor(() => {
      expect(spy).toHaveBeenNthCalledWith(
        3,
        { status: 'dropped', page: 1, limit: 12 },
        expect.anything()
      );
    });
    expect(screen.getByText('No dropped courses')).toBeTruthy();
  });

  it('handles 401, 403, invalid response, and error retry cleanly', async () => {
    const spy = vi
      .spyOn(enrollmentService, 'getMyEnrollments')
      .mockRejectedValueOnce({ status: 401, message: 'Unauthorized' })
      .mockRejectedValueOnce({ status: 403, message: 'Forbidden' })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        enrollments: [],
        pagination: {
          page: 1,
          limit: 12,
          totalItems: 0,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      });

    renderMyCourses();

    await waitFor(() => {
      expect(screen.getByText(/session has expired/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await waitFor(() => {
      expect(screen.getByText(/do not have permission/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await waitFor(() => {
      expect(screen.getByText(/unexpected response/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await waitFor(() => {
      expect(screen.getByText('No enrollments yet')).toBeTruthy();
    });
    expect(spy).toHaveBeenCalledTimes(4);
  });

  it('enforces student-only route protection and sidebar link visibility', () => {
    const renderProtected = (authValue) =>
      render(
        <AuthContext.Provider value={authValue}>
          <MemoryRouter initialEntries={[ROUTES.MY_COURSES]}>
            {authValue.isAuthenticated && <Sidebar isOpen onClose={vi.fn()} />}
            <Routes>
              <Route element={<ProtectedRoute allowedRoles={['student']} />}>
                <Route path={ROUTES.MY_COURSES} element={<div>Student My Courses</div>} />
              </Route>
              <Route path={ROUTES.LOGIN} element={<div>Login Page</div>} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      );

    renderProtected({ isAuthenticated: false, isLoading: false, user: null });
    expect(screen.getByText('Login Page')).toBeTruthy();
    cleanup();

    renderProtected({
      isAuthenticated: true,
      isLoading: false,
      user: { id: 'i1', name: 'Inst', email: 'i@example.com', role: 'instructor' },
      logout: vi.fn(),
    });
    expect(screen.getByText('Access Denied')).toBeTruthy();
    expect(screen.queryByText('My Courses')).toBeNull();
    cleanup();

    renderProtected({
      isAuthenticated: true,
      isLoading: false,
      user: { id: 's1', name: 'Stu', email: 's@example.com', role: 'student' },
      logout: vi.fn(),
    });
    expect(screen.getByText('Student My Courses')).toBeTruthy();
    expect(screen.getAllByText('My Courses').length).toBeGreaterThan(0);
  });

  it('prevents stale responses across rapid filter switches and renders Active/Completed empty states', async () => {
    let resolveActive;
    const activePromise = new Promise((resolve) => {
      resolveActive = resolve;
    });

    const emptyPage = {
      enrollments: [],
      pagination: {
        page: 1,
        limit: 12,
        totalItems: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    };

    vi.spyOn(enrollmentService, 'getMyEnrollments')
      .mockResolvedValueOnce({
        enrollments: [SAMPLE_ENROLLMENTS[0]],
        pagination: { ...emptyPage.pagination, totalItems: 1 },
      })
      .mockImplementationOnce(() => activePromise) // slow Active request
      .mockResolvedValueOnce({
        enrollments: [SAMPLE_ENROLLMENTS[1]],
        pagination: { ...emptyPage.pagination, totalItems: 1 },
      }) // fast Completed request
      .mockResolvedValueOnce(emptyPage) // Active empty
      .mockResolvedValueOnce(emptyPage); // Completed empty

    renderMyCourses();
    await waitFor(() => {
      expect(screen.getByText('Full-Stack MERN')).toBeTruthy();
    });

    // Switch to Active (slow), then immediately to Completed (fast)
    fireEvent.click(screen.getByRole('tab', { name: 'Active' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Completed' }));

    await waitFor(() => {
      expect(screen.getByText('Database Design')).toBeTruthy();
    });

    // Resolve stale Active request late -> must NOT overwrite Completed result
    resolveActive({
      enrollments: [SAMPLE_ENROLLMENTS[0]],
      pagination: { ...emptyPage.pagination, totalItems: 1 },
    });
    await waitFor(() => {
      expect(screen.getByText('Database Design')).toBeTruthy();
    });
    expect(screen.queryByText('Full-Stack MERN')).toBeNull();

    // Verify Active & Completed empty state messages
    fireEvent.click(screen.getByRole('tab', { name: 'Active' }));
    await waitFor(() => {
      expect(screen.getByText('No active enrollments')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Completed' }));
    await waitFor(() => {
      expect(screen.getByText('No completed courses yet')).toBeTruthy();
    });
  });
});
