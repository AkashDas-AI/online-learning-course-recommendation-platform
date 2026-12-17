import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { ROUTES } from '../constants/routes';
import { courseService, normalizeCourse } from '../services/courseService';
import { enrollmentService } from '../services/enrollmentService';
import { progressService } from '../services/progressService';
import { CoursesPage } from '../pages/CoursesPage';
import { CourseDetailsPage } from '../pages/CourseDetailsPage';
import { LoginPage } from '../pages/LoginPage';

const SAMPLE_COURSE = {
  id: '65f000000000000000000101',
  title: 'Applied Node Architecture',
  slug: 'applied-node-architecture',
  description: 'Production-grade backend engineering.',
  category: 'Backend Engineering',
  categoryId: '65f000000000000000000001',
  categorySlug: 'backend-engineering',
  instructor: 'Akash Das',
  level: 'Intermediate',
  tags: ['node', 'express'],
  durationHours: 8,
  totalLessons: 2,
  rating: 4.9,
  reviewCount: 15,
  isPublished: true,
  lessons: [
    { id: 'l1', _id: 'l1', title: 'Event Loop Deep Dive', durationMinutes: 20, order: 1 },
    { id: 'l2', _id: 'l2', title: 'Stream Pipelines', durationMinutes: 25, order: 2 },
  ],
};

function LocationProbe() {
  const location = useLocation();
  return (
    <span data-testid="location-state">
      {location.pathname}|{location.state?.from?.pathname || 'none'}
    </span>
  );
}

function renderWorkflowRouter(authOverrides = {}, initialEntries = [ROUTES.COURSES]) {
  const authValue = {
    user: null,
    isAuthenticated: false,
    isLoading: false,
    error: null,
    role: authOverrides.user?.role || 'guest',
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    clearError: vi.fn(),
    ...authOverrides,
  };

  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route path={ROUTES.COURSES} element={<CoursesPage />} />
          <Route path={ROUTES.COURSE_DETAILS} element={<CourseDetailsPage />} />
          <Route path={ROUTES.LOGIN} element={<LoginPage />} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('Phase 11 Task 4: Frontend Workflow & Edge-Case Integration', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('walks guest from CoursesPage catalog to CourseDetailsPage and redirects to LoginPage on Enroll Now', async () => {
    vi.spyOn(courseService, 'getCategories').mockResolvedValue([
      {
        _id: '65f000000000000000000001',
        id: '65f000000000000000000001',
        name: 'Backend Engineering',
        slug: 'backend-engineering',
        publishedCourseCount: 1,
      },
    ]);
    vi.spyOn(courseService, 'getPublishedCourses').mockResolvedValue({
      courses: [SAMPLE_COURSE],
      pagination: {
        page: 1,
        limit: 12,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
    vi.spyOn(courseService, 'getPublishedCourseById').mockResolvedValue(SAMPLE_COURSE);

    renderWorkflowRouter();

    await waitFor(() => {
      expect(screen.getByText('Applied Node Architecture')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('link', { name: 'View Course' }));

    await waitFor(() => {
      expect(screen.getByText('Event Loop Deep Dive')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Sign in to Enroll' }));

    await waitFor(() => {
      expect(screen.getByTestId('location-state').textContent).toBe(
        `/login|/courses/${SAMPLE_COURSE.id}`
      );
    });
  });

  it('persists completed lesson state across CourseDetailsPage remount (simulated refresh)', async () => {
    vi.spyOn(courseService, 'getPublishedCourseById').mockResolvedValue(SAMPLE_COURSE);
    vi.spyOn(enrollmentService, 'findEnrollmentForCourse').mockResolvedValue({
      id: 'enr-1',
      status: 'active',
      progressPercentage: 50,
    });
    vi.spyOn(progressService, 'getCourseProgress').mockResolvedValue({
      id: 'prog-1',
      courseId: SAMPLE_COURSE.id,
      completedLessonIds: ['l1'],
      uniqueCompletedLessons: 1,
      totalLessonsSnapshot: 2,
      progressPercentage: 50,
      enrollment: { id: 'enr-1', status: 'active', progressPercentage: 50 },
    });

    const firstRender = renderWorkflowRouter(
      {
        isAuthenticated: true,
        user: { id: 'stu-1', name: 'Student One', role: 'student' },
      },
      [`/courses/${SAMPLE_COURSE.id}`]
    );

    await waitFor(() => {
      expect(screen.getByText('50%')).toBeTruthy();
      expect(screen.getByText('1 of 2 lessons completed')).toBeTruthy();
    });

    // Simulate page refresh via unmount + fresh mount
    firstRender.unmount();

    renderWorkflowRouter(
      {
        isAuthenticated: true,
        user: { id: 'stu-1', name: 'Student One', role: 'student' },
      },
      [`/courses/${SAMPLE_COURSE.id}`]
    );

    await waitFor(() => {
      expect(screen.getByText('50%')).toBeTruthy();
      expect(screen.getByText('1 of 2 lessons completed')).toBeTruthy();
    });
  });

  it('handles zero-lesson courses, missing category/instructor refs, and unpublished-before-enrollment 404 safely', async () => {
    const normalizedOrphan = normalizeCourse({
      _id: '65f000000000000000000999',
      title: 'Zero Lesson Orphan Course',
      description: 'Course without lessons or populated refs.',
      category: null,
      instructor: null,
      lessons: [],
      totalLessons: 0,
      isPublished: true,
    });
    expect(normalizedOrphan.category).toBe('General');
    expect(normalizedOrphan.instructor).toBe('Instructor');

    vi.spyOn(courseService, 'getPublishedCourseById').mockResolvedValue(normalizedOrphan);
    vi.spyOn(enrollmentService, 'findEnrollmentForCourse').mockResolvedValue(null);
    vi.spyOn(enrollmentService, 'enrollInCourse').mockRejectedValue({
      status: 404,
      message: 'Course not found or unavailable for enrollment.',
      data: { error: { code: 'COURSE_NOT_FOUND' } },
    });

    renderWorkflowRouter(
      {
        isAuthenticated: true,
        user: { id: 'stu-1', name: 'Student One', role: 'student' },
      },
      [`/courses/${normalizedOrphan.id}`]
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Zero Lesson Orphan Course' })
      ).toBeTruthy();
      expect(
        screen.getByText('No lessons have been listed for this course yet.')
      ).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Enroll Now' }));

    await waitFor(() => {
      expect(
        screen.getByText('This course is no longer available for enrollment.')
      ).toBeTruthy();
    });
  });
});
