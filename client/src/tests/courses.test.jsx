import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import apiClient from '../services/apiClient';
import {
  buildCourseQueryParams,
  courseService,
} from '../services/courseService';
import { CoursesPage } from '../pages/CoursesPage';
import { CourseDetailsPage } from '../pages/CourseDetailsPage';
import { ROUTES } from '../constants/routes';

const SAMPLE_API_COURSE = {
  _id: '65f000000000000000000101',
  title: 'MERN Stack Engineering',
  slug: 'mern-stack-engineering',
  description: 'Build production MERN applications with clean architecture.',
  category: { _id: 'cat1', name: 'Web Development', slug: 'web-development' },
  instructor: { _id: 'inst1', name: 'Ananya Sen' },
  level: 'Intermediate',
  tags: ['React', 'Express'],
  durationHours: 18,
  totalLessons: 2,
  averageRating: 4.8,
  reviewCount: 42,
  isPublished: true,
  lessons: [
    { _id: 'l2', title: 'Express APIs', durationMinutes: 30, order: 2 },
    { _id: 'l1', title: 'React Setup', durationMinutes: 20, order: 1 },
  ],
};

describe('Public Course Catalog Integration', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('courseService', () => {
    it('serializes query parameters and normalizes published course list', async () => {
      const params = buildCourseQueryParams({
        search: '  MERN ',
        category: 'all',
        level: 'All',
        sort: 'rating',
        page: 2,
        limit: 12,
      });
      expect(params).toEqual({ search: 'MERN', sort: 'rating', page: 2, limit: 12 });

      const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: {
          success: true,
          data: {
            courses: [SAMPLE_API_COURSE],
            pagination: {
              page: 2,
              limit: 12,
              totalItems: 13,
              totalPages: 2,
              hasNextPage: false,
              hasPrevPage: true,
            },
          },
        },
      });

      const result = await courseService.getPublishedCourses({
        search: 'MERN',
        category: 'web-development',
        level: 'Intermediate',
        sort: 'rating',
        page: 2,
      });

      expect(getSpy).toHaveBeenCalledWith('/courses', {
        params: {
          search: 'MERN',
          category: 'web-development',
          level: 'Intermediate',
          sort: 'rating',
          page: 2,
          limit: 12,
        },
        signal: undefined,
      });
      expect(result.courses[0]).toMatchObject({
        id: '65f000000000000000000101',
        title: 'MERN Stack Engineering',
        category: 'Web Development',
        instructor: 'Ananya Sen',
        rating: 4.8,
      });
      expect(result.pagination.totalPages).toBe(2);
    });

    it('retrieves course details by ID and propagates API errors', async () => {
      vi.spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          data: { success: true, data: { course: SAMPLE_API_COURSE } },
        })
        .mockRejectedValueOnce({ status: 404, message: 'Course not found.' });

      const course = await courseService.getPublishedCourseById(
        '65f000000000000000000101'
      );
      expect(course.lessons[0].title).toBe('React Setup');

      await expect(
        courseService.getPublishedCourseById('missing')
      ).rejects.toMatchObject({ status: 404 });
    });

    it('propagates API errors from getPublishedCourses', async () => {
      vi.spyOn(apiClient, 'get').mockRejectedValueOnce({
        status: 500,
        message: 'Catalog service unavailable.',
      });

      await expect(
        courseService.getPublishedCourses({ search: 'react', page: 1 })
      ).rejects.toMatchObject({
        status: 500,
        message: 'Catalog service unavailable.',
      });
    });

    it('retrieves and normalizes active categories and rejects malformed responses', async () => {
      const controller = new AbortController();
      const getSpy = vi
        .spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          data: {
            success: true,
            data: {
              categories: [
                {
                  _id: 'cat-1',
                  name: 'Web Development',
                  slug: 'web-development',
                  description: 'Web',
                  publishedCourseCount: 2,
                },
              ],
            },
          },
        })
        .mockResolvedValueOnce({ data: { success: true, data: {} } });

      const categories = await courseService.getCategories({
        signal: controller.signal,
      });
      expect(getSpy).toHaveBeenCalledWith('/categories', {
        signal: controller.signal,
      });
      expect(categories[0]).toMatchObject({
        _id: 'cat-1',
        name: 'Web Development',
        slug: 'web-development',
        publishedCourseCount: 2,
      });

      await expect(courseService.getCategories()).rejects.toThrow(
        /unexpected categories response/i
      );
    });
  });

  describe('CoursesPage UI', () => {
    const SAMPLE_CATEGORIES = [
      {
        _id: 'cat-web',
        id: 'cat-web',
        name: 'Web Development',
        slug: 'web-development',
        publishedCourseCount: 2,
      },
    ];

    it('renders loading state, courses, pagination, and handles filters and next page', async () => {
      vi.spyOn(courseService, 'getCategories').mockResolvedValue(SAMPLE_CATEGORIES);
      const spy = vi
        .spyOn(courseService, 'getPublishedCourses')
        .mockResolvedValue({
          courses: [
            {
              id: 'c1',
              title: 'MERN Stack Engineering',
              description: 'Full-stack MERN course.',
              category: 'Web Development',
              categorySlug: 'web-development',
              instructor: 'Ananya Sen',
              level: 'Intermediate',
              tags: ['React'],
              durationHours: 18,
              totalLessons: 10,
              rating: 4.8,
              reviewCount: 42,
            },
          ],
          pagination: {
            page: 1,
            limit: 12,
            totalItems: 15,
            totalPages: 2,
            hasNextPage: true,
            hasPrevPage: false,
          },
        });

      render(
        <MemoryRouter>
          <CoursesPage />
        </MemoryRouter>
      );

      expect(screen.getByText('Loading courses...')).toBeTruthy();

      await waitFor(() => {
        expect(screen.getByText('MERN Stack Engineering')).toBeTruthy();
      });
      expect(screen.getByText('Showing 1 of 15 courses')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Previous' }).disabled).toBe(true);
      expect(screen.getByRole('button', { name: 'Next' }).disabled).toBe(false);

      // Level filter resets to page 1 and calls API with level
      fireEvent.click(screen.getByRole('button', { name: 'Intermediate' }));
      await waitFor(() => {
        expect(spy).toHaveBeenLastCalledWith(
          expect.objectContaining({ level: 'Intermediate', page: 1 }),
          expect.anything()
        );
      });

      // Sort change
      fireEvent.change(screen.getByLabelText('Sort:'), {
        target: { value: 'rating' },
      });
      await waitFor(() => {
        expect(spy).toHaveBeenLastCalledWith(
          expect.objectContaining({ sort: 'rating', page: 1 }),
          expect.anything()
        );
      });

      // Next page
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      await waitFor(() => {
        expect(spy).toHaveBeenLastCalledWith(
          expect.objectContaining({ page: 2 }),
          expect.anything()
        );
      });
    });

    it('renders empty state with filter reset and error state with retry', async () => {
      vi.spyOn(courseService, 'getCategories').mockResolvedValue(SAMPLE_CATEGORIES);
      const spy = vi
        .spyOn(courseService, 'getPublishedCourses')
        .mockRejectedValueOnce({ status: 500, message: 'Server unavailable.' })
        .mockResolvedValueOnce({
          courses: [],
          pagination: {
            page: 1,
            limit: 12,
            totalItems: 0,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
        });

      render(
        <MemoryRouter>
          <CoursesPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Server unavailable.')).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
      await waitFor(() => {
        expect(screen.getByText('No matching courses found')).toBeTruthy();
      });
      expect(spy).toHaveBeenCalledTimes(2);
    });

    it('supports debounced search, category filtering, and pagination boundaries', async () => {
      vi.spyOn(courseService, 'getCategories').mockResolvedValue(SAMPLE_CATEGORIES);
      const spy = vi
        .spyOn(courseService, 'getPublishedCourses')
        .mockImplementation(async ({ page = 1 } = {}) => ({
          courses: [
            {
              id: `c-${page}`,
              title: `Catalog Course Page ${page}`,
              description: 'Course description.',
              category: 'Web Development',
              categorySlug: 'web-development',
              instructor: 'Ananya Sen',
              level: 'Beginner',
              tags: ['React'],
              durationHours: 8,
              totalLessons: 4,
              rating: 4.7,
              reviewCount: 15,
            },
          ],
          pagination: {
            page,
            limit: 12,
            totalItems: 20,
            totalPages: 2,
            hasNextPage: page < 2,
            hasPrevPage: page > 1,
          },
        }));

      render(
        <MemoryRouter>
          <CoursesPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Catalog Course Page 1')).toBeTruthy();
      });

      // Navigate to last page and verify Next boundary is disabled
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      await waitFor(() => {
        expect(screen.getByText('Catalog Course Page 2')).toBeTruthy();
      });
      expect(screen.getByRole('button', { name: 'Next' }).disabled).toBe(true);
      expect(screen.getByRole('button', { name: 'Previous' }).disabled).toBe(false);

      // Navigate back using Previous
      fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
      await waitFor(() => {
        expect(screen.getByText('Catalog Course Page 1')).toBeTruthy();
      });
      expect(screen.getByRole('button', { name: 'Previous' }).disabled).toBe(true);

      // Category filtering resets to page 1 and passes category slug (also displays real count)
      const webTab = screen.getByRole('tab', { name: /Web Development/i });
      expect(webTab.textContent).toContain('2');
      fireEvent.click(webTab);
      await waitFor(() => {
        expect(spy).toHaveBeenLastCalledWith(
          expect.objectContaining({ category: 'web-development', page: 1 }),
          expect.anything()
        );
      });

      // Debounced search triggers API call with trimmed search term and page 1
      fireEvent.change(screen.getByLabelText('Search courses'), {
        target: { value: 'React' },
      });
      await waitFor(() => {
        expect(spy).toHaveBeenLastCalledWith(
          expect.objectContaining({ search: 'React', page: 1 }),
          expect.anything()
        );
      });
    });

    it('handles category loading error with retry and empty categories cleanly', async () => {
      const catSpy = vi
        .spyOn(courseService, 'getCategories')
        .mockRejectedValueOnce({ status: 500, message: 'Categories failed.' })
        .mockResolvedValueOnce([]);
      vi.spyOn(courseService, 'getPublishedCourses').mockResolvedValue({
        courses: [],
        pagination: {
          page: 1,
          limit: 12,
          totalItems: 0,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      });

      render(
        <MemoryRouter>
          <CoursesPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Categories failed.')).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Retry Categories' }));
      await waitFor(() => {
        expect(screen.getByText('No active categories available yet.')).toBeTruthy();
      });
      expect(catSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('CourseDetailsPage UI', () => {
    const GUEST_AUTH = {
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      clearError: vi.fn(),
    };

    it('renders loading, course details, 404 not-found, general error retry, and avoids stale data across IDs', async () => {
      function CourseSwitcher() {
        const navigate = useNavigate();
        return (
          <button type="button" onClick={() => navigate('/courses/course-2')}>
            Switch Course
          </button>
        );
      }

      const spy = vi
        .spyOn(courseService, 'getPublishedCourseById')
        .mockResolvedValueOnce({
          id: 'course-1',
          title: 'First Published Course',
          description: 'First course description.',
          category: 'Web Development',
          categorySlug: 'web-development',
          instructor: 'Instructor One',
          level: 'Beginner',
          tags: ['HTML'],
          durationHours: 6,
          totalLessons: 1,
          rating: 4.5,
          reviewCount: 10,
          lessons: [{ id: 'l1', title: 'Intro Lesson', duration: '15m', order: 1 }],
        })
        .mockResolvedValueOnce({
          id: 'course-2',
          title: 'Second Published Course',
          description: 'Second course description.',
          category: 'Data Science & ML',
          categorySlug: 'data-science',
          instructor: 'Instructor Two',
          level: 'Advanced',
          tags: ['ML'],
          durationHours: 20,
          totalLessons: 0,
          rating: 4.9,
          reviewCount: 25,
          lessons: [],
        })
        .mockRejectedValueOnce({ status: 404, message: 'Course not found.' })
        .mockRejectedValueOnce({ status: 500, message: 'Internal error.' });

      render(
        <AuthContext.Provider value={GUEST_AUTH}>
          <MemoryRouter initialEntries={['/courses/course-1']}>
            <CourseSwitcher />
            <Routes>
              <Route path={ROUTES.COURSE_DETAILS} element={<CourseDetailsPage />} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      );

      expect(screen.getByText('Loading course details...')).toBeTruthy();

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: 'First Published Course' })).toBeTruthy();
      });
      expect(screen.getByText('Intro Lesson')).toBeTruthy();

      fireEvent.click(screen.getByText('Switch Course'));
      await waitFor(() => {
        expect(screen.getByRole('heading', { name: 'Second Published Course' })).toBeTruthy();
      });
      expect(screen.queryByRole('heading', { name: 'First Published Course' })).toBeNull();
      expect(spy).toHaveBeenCalledTimes(2);

      // 404 Not Found
      cleanup();
      render(
        <AuthContext.Provider value={GUEST_AUTH}>
          <MemoryRouter initialEntries={['/courses/missing']}>
            <Routes>
              <Route path={ROUTES.COURSE_DETAILS} element={<CourseDetailsPage />} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      );
      await waitFor(() => {
        expect(screen.getByText('Course not found')).toBeTruthy();
      });

      // 500 Error State
      cleanup();
      render(
        <AuthContext.Provider value={GUEST_AUTH}>
          <MemoryRouter initialEntries={['/courses/broken']}>
            <Routes>
              <Route path={ROUTES.COURSE_DETAILS} element={<CourseDetailsPage />} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      );
      await waitFor(() => {
        expect(screen.getByText('Internal error.')).toBeTruthy();
      });
    });

    it('treats 400 malformed ID as not-found and recovers from API error on retry', async () => {
      const spy = vi
        .spyOn(courseService, 'getPublishedCourseById')
        .mockRejectedValueOnce({ status: 400, message: 'Invalid course identifier.' })
        .mockRejectedValueOnce({ status: 500, message: 'Temporary error.' })
        .mockResolvedValueOnce({
          id: 'course-ok',
          title: 'Recovered Course',
          description: 'Loaded after retry.',
          category: 'Web Development',
          categorySlug: 'web-development',
          instructor: 'Instructor One',
          level: 'Beginner',
          tags: ['JS'],
          durationHours: 4,
          totalLessons: 0,
          rating: 4.6,
          reviewCount: 5,
          lessons: [],
        });

      render(
        <AuthContext.Provider value={GUEST_AUTH}>
          <MemoryRouter initialEntries={['/courses/bad-id']}>
            <Routes>
              <Route path={ROUTES.COURSE_DETAILS} element={<CourseDetailsPage />} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      );
      await waitFor(() => {
        expect(screen.getByText('Course not found')).toBeTruthy();
      });

      cleanup();
      render(
        <AuthContext.Provider value={GUEST_AUTH}>
          <MemoryRouter initialEntries={['/courses/course-ok']}>
            <Routes>
              <Route path={ROUTES.COURSE_DETAILS} element={<CourseDetailsPage />} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      );
      await waitFor(() => {
        expect(screen.getByText('Temporary error.')).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
      await waitFor(() => {
        expect(screen.getByRole('heading', { name: 'Recovered Course' })).toBeTruthy();
      });
      expect(spy).toHaveBeenCalledTimes(3);
    });
  });
});
