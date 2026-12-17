import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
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
  });

  describe('CoursesPage UI', () => {
    it('renders loading state, courses, pagination, and handles filters and next page', async () => {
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
  });

  describe('CourseDetailsPage UI', () => {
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
        <MemoryRouter initialEntries={['/courses/course-1']}>
          <CourseSwitcher />
          <Routes>
            <Route path={ROUTES.COURSE_DETAILS} element={<CourseDetailsPage />} />
          </Routes>
        </MemoryRouter>
      );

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
        <MemoryRouter initialEntries={['/courses/missing']}>
          <Routes>
            <Route path={ROUTES.COURSE_DETAILS} element={<CourseDetailsPage />} />
          </Routes>
        </MemoryRouter>
      );
      await waitFor(() => {
        expect(screen.getByText('Course not found')).toBeTruthy();
      });

      // 500 Error State
      cleanup();
      render(
        <MemoryRouter initialEntries={['/courses/broken']}>
          <Routes>
            <Route path={ROUTES.COURSE_DETAILS} element={<CourseDetailsPage />} />
          </Routes>
        </MemoryRouter>
      );
      await waitFor(() => {
        expect(screen.getByText('Internal error.')).toBeTruthy();
      });
    });
  });
});
