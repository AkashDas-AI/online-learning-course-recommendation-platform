import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { AuthContext } from '../context/AuthContext';
import apiClient from '../services/apiClient';
import { courseService } from '../services/courseService';
import { enrollmentService } from '../services/enrollmentService';
import { CourseDetailsPage } from '../pages/CourseDetailsPage';
import { LoginPage } from '../pages/LoginPage';

const SAMPLE_COURSE = {
  id: 'course-101',
  title: 'Applied Node.js Architecture',
  description: 'Build scalable Express and MongoDB services.',
  category: 'Backend Engineering',
  categorySlug: 'backend-engineering',
  instructor: 'Ananya Sen',
  level: 'Intermediate',
  tags: ['Node.js', 'Express'],
  durationHours: 14,
  totalLessons: 2,
  rating: 4.8,
  reviewCount: 30,
  lessons: [{ id: 'l1', title: 'Express Pipeline', duration: '20m', order: 1 }],
};

function renderDetails(authOverrides = {}, initialEntries = ['/courses/course-101']) {
  const authValue = {
    user: { id: 'stu-1', name: 'Student One', email: 'stu@example.com', role: 'student' },
    isAuthenticated: true,
    isLoading: false,
    error: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    clearError: vi.fn(),
    ...authOverrides,
  };

  function LoginLocationProbe() {
    const location = useLocation();
    return (
      <div>
        <span>Login Redirect Target</span>
        <span data-testid="from-path">{location.state?.from?.pathname || ''}</span>
      </div>
    );
  }

  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route path={ROUTES.COURSE_DETAILS} element={<CourseDetailsPage />} />
          <Route path={ROUTES.LOGIN} element={<LoginLocationProbe />} />
          <Route path={ROUTES.MY_COURSES} element={<div>My Courses Page</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('Student Enrollment Integration (Phase 7 Task 2)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('enrollmentService', () => {
    it('submits enrollment POST, fetches enrollments with signal, finds course match, and propagates errors', async () => {
      const rawEnrollment = {
        _id: 'enr-1',
        student: 'stu-1',
        course: { _id: 'course-101', title: 'Applied Node.js Architecture', isPublished: true },
        status: 'active',
        progressPercentage: 0,
      };

      const postSpy = vi
        .spyOn(apiClient, 'post')
        .mockResolvedValueOnce({
          data: { success: true, data: { enrollment: rawEnrollment } },
        })
        .mockRejectedValueOnce({
          status: 409,
          message: 'You are already enrolled in this course.',
          data: { error: { code: 'ALREADY_ENROLLED' }, code: 'ALREADY_ENROLLED' },
        });

      const controller = new AbortController();
      const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            enrollments: [rawEnrollment],
            pagination: {
              page: 1,
              limit: 50,
              totalItems: 1,
              totalPages: 1,
              hasNextPage: false,
              hasPrevPage: false,
            },
          },
        },
      });

      const created = await enrollmentService.enrollInCourse('course-101');
      expect(postSpy).toHaveBeenNthCalledWith(1, '/enrollments', {
        courseId: 'course-101',
      });
      expect(created).toMatchObject({
        id: 'enr-1',
        courseId: 'course-101',
        status: 'active',
        progressPercentage: 0,
      });

      const found = await enrollmentService.findEnrollmentForCourse(
        'course-101',
        controller.signal
      );
      expect(getSpy).toHaveBeenCalledWith('/enrollments', {
        params: { page: 1, limit: 50 },
        signal: controller.signal,
      });
      expect(found?.id).toBe('enr-1');

      await expect(
        enrollmentService.enrollInCourse('course-101')
      ).rejects.toMatchObject({
        status: 409,
        data: { code: 'ALREADY_ENROLLED' },
      });
    });

    it('paginates findEnrollmentForCourse safely and respects AbortSignal', async () => {
      const getSpy = vi
        .spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          data: {
            success: true,
            data: {
              enrollments: [{ _id: 'e1', course: 'other-course', status: 'active' }],
              pagination: {
                page: 1,
                limit: 50,
                totalItems: 51,
                totalPages: 2,
                hasNextPage: true,
                hasPrevPage: false,
              },
            },
          },
        })
        .mockResolvedValueOnce({
          data: {
            success: true,
            data: {
              enrollments: [{ _id: 'e51', course: 'target-course', status: 'active' }],
              pagination: {
                page: 2,
                limit: 50,
                totalItems: 51,
                totalPages: 2,
                hasNextPage: false,
                hasPrevPage: true,
              },
            },
          },
        });

      const match = await enrollmentService.findEnrollmentForCourse('target-course');
      expect(getSpy).toHaveBeenCalledTimes(2);
      expect(match?.id).toBe('e51');

      const abortedController = new AbortController();
      abortedController.abort();
      const abortedResult = await enrollmentService.findEnrollmentForCourse(
        'target-course',
        abortedController.signal
      );
      expect(abortedResult).toBeNull();
      expect(getSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('CourseDetailsPage enrollment states', () => {
    it('redirects guests to login while preserving return destination and blocks open redirects on LoginPage', async () => {
      vi.spyOn(courseService, 'getPublishedCourseById').mockResolvedValueOnce(
        SAMPLE_COURSE
      );

      renderDetails({ isAuthenticated: false, user: null });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Sign in to Enroll' })).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Sign in to Enroll' }));
      expect(screen.getByText('Login Redirect Target')).toBeTruthy();
      expect(screen.getByTestId('from-path').textContent).toBe('/courses/course-101');

      cleanup();
      render(
        <AuthContext.Provider
          value={{
            user: { id: 'stu-1', role: 'student' },
            isAuthenticated: true,
            isLoading: false,
            login: vi.fn(),
          }}
        >
          <MemoryRouter
            initialEntries={[
              { pathname: ROUTES.LOGIN, state: { from: { pathname: '//evil.example.com' } } },
            ]}
          >
            <Routes>
              <Route path={ROUTES.LOGIN} element={<LoginPage />} />
              <Route path={ROUTES.DASHBOARD} element={<div>Safe Dashboard</div>} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      );
      expect(screen.getByText('Safe Dashboard')).toBeTruthy();
    });

    it('shows checking state during lookup, then Enroll Now, pending lock, and My Courses link on success', async () => {
      vi.spyOn(courseService, 'getPublishedCourseById').mockResolvedValueOnce(
        SAMPLE_COURSE
      );

      let resolveLookup;
      vi.spyOn(enrollmentService, 'findEnrollmentForCourse').mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveLookup = resolve;
          })
      );

      let resolveEnroll;
      const enrollSpy = vi
        .spyOn(enrollmentService, 'enrollInCourse')
        .mockImplementation(
          () =>
            new Promise((resolve) => {
              resolveEnroll = resolve;
            })
        );

      renderDetails();

      await waitFor(() => {
        expect(screen.getByText('Checking enrollment status...')).toBeTruthy();
      });
      expect(screen.queryByRole('button', { name: 'Enroll Now' })).toBeNull();

      resolveLookup(null);
      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Enroll Now' })).toBeTruthy();
      });

      // Click Enroll Now twice while pending -> only 1 POST call
      const btn = screen.getByRole('button', { name: 'Enroll Now' });
      fireEvent.click(btn);
      fireEvent.click(btn);
      expect(screen.getByRole('button', { name: 'Enrolling...' }).disabled).toBe(true);
      expect(enrollSpy).toHaveBeenCalledTimes(1);

      resolveEnroll({ id: 'enr-1', courseId: 'course-101', status: 'active' });
      await waitFor(() => {
        expect(screen.getByText('You are now enrolled in this course!')).toBeTruthy();
      });
      expect(screen.getByText('Enrolled')).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Go to My Courses' }).getAttribute('href')).toBe(
        ROUTES.MY_COURSES
      );
      expect(screen.queryByRole('button', { name: 'Enroll Now' })).toBeNull();
    });

    it('shows enrolled state immediately when student is already enrolled and hides actions for staff', async () => {
      vi.spyOn(courseService, 'getPublishedCourseById').mockResolvedValue(
        SAMPLE_COURSE
      );
      vi.spyOn(enrollmentService, 'findEnrollmentForCourse').mockResolvedValueOnce({
        id: 'enr-existing',
        courseId: 'course-101',
        status: 'active',
      });

      renderDetails();

      await waitFor(() => {
        expect(screen.getByText('Enrolled')).toBeTruthy();
      });
      expect(screen.getByRole('link', { name: 'Go to My Courses' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Enroll Now' })).toBeNull();

      // Instructor & Admin do not see Enroll Now
      for (const role of ['instructor', 'admin']) {
        cleanup();
        renderDetails({
          user: { id: `${role}-1`, name: role, email: `${role}@example.com`, role },
        });
        await waitFor(() => {
          expect(screen.getByText('Enrollment is available for student accounts.')).toBeTruthy();
        });
        expect(screen.queryByRole('button', { name: 'Enroll Now' })).toBeNull();
      }
    });

    it('handles 409 ALREADY_ENROLLED as enrolled and surfaces 401, 403 CSRF, 404, and 500 errors safely', async () => {
      vi.spyOn(courseService, 'getPublishedCourseById').mockResolvedValue(
        SAMPLE_COURSE
      );
      vi.spyOn(enrollmentService, 'findEnrollmentForCourse').mockResolvedValue(null);
      vi.spyOn(enrollmentService, 'enrollInCourse')
        .mockRejectedValueOnce({ status: 403, data: { code: 'CSRF_TOKEN_INVALID' } })
        .mockRejectedValueOnce({ status: 401, message: 'Unauthorized' })
        .mockRejectedValueOnce({ status: 404, data: { code: 'COURSE_NOT_FOUND' } })
        .mockRejectedValueOnce({ status: 500, message: 'Server unavailable.' })
        .mockRejectedValueOnce({ status: 409, data: { code: 'ALREADY_ENROLLED' } });

      renderDetails();

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Enroll Now' })).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Enroll Now' }));
      await waitFor(() => {
        expect(screen.getByText(/Security verification failed/i)).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Enroll Now' }));
      await waitFor(() => {
        expect(screen.getByText(/session has expired/i)).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Enroll Now' }));
      await waitFor(() => {
        expect(screen.getByText(/no longer available for enrollment/i)).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Enroll Now' }));
      await waitFor(() => {
        expect(screen.getByText('Server unavailable.')).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Enroll Now' }));
      await waitFor(() => {
        expect(screen.getByText('You are already enrolled in this course.')).toBeTruthy();
      });
      expect(screen.getByText('Enrolled')).toBeTruthy();
    });
  });
});
