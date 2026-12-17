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
import { courseService } from '../services/courseService';
import { HomePage } from '../pages/HomePage';

const SAMPLE_COURSES = [
  {
    id: '65f000000000000000000101',
    title: 'Live MERN Engineering',
    description: 'Production MERN course.',
    category: 'Web Development',
    categorySlug: 'web-development',
    instructor: 'Ananya Sen',
    level: 'Intermediate',
    tags: ['React'],
    durationHours: 24,
    totalLessons: 4,
    rating: 4.9,
    reviewCount: 40,
  },
  {
    id: '65f000000000000000000102',
    title: 'Live Machine Learning',
    description: 'Recommendation systems.',
    category: 'Data Science and Machine Learning',
    categorySlug: 'data-science',
    instructor: 'Dr. Mehta',
    level: 'Intermediate',
    tags: ['Python'],
    durationHours: 20,
    totalLessons: 3,
    rating: 4.8,
    reviewCount: 25,
  },
];

const SAMPLE_CATEGORIES = [
  {
    _id: 'cat-1',
    id: 'cat-1',
    name: 'Web Development',
    slug: 'web-development',
    publishedCourseCount: 2,
  },
  {
    _id: 'cat-2',
    id: 'cat-2',
    name: 'Cloud and DevOps',
    slug: 'cloud-devops',
    publishedCourseCount: 0,
  },
];

describe('HomePage Live Integration (Data Readiness Task 3)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('retrieves and renders live featured courses, categories with zero-count visibility, and preserves major sections', async () => {
    const coursesSpy = vi
      .spyOn(courseService, 'getPublishedCourses')
      .mockResolvedValueOnce({
        courses: SAMPLE_COURSES,
        pagination: { page: 1, limit: 3, totalItems: 2, totalPages: 1 },
      });
    const categoriesSpy = vi
      .spyOn(courseService, 'getCategories')
      .mockResolvedValueOnce(SAMPLE_CATEGORIES);

    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    expect(screen.getByText('Loading featured courses...')).toBeTruthy();
    expect(screen.getByText('Loading categories...')).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByText('Live MERN Engineering')).toBeTruthy();
    });
    expect(screen.getByText('Live Machine Learning')).toBeTruthy();

    expect(coursesSpy).toHaveBeenCalledWith(
      { sort: 'popular', limit: 3 },
      expect.any(AbortSignal)
    );
    expect(categoriesSpy).toHaveBeenCalledWith({ signal: expect.any(AbortSignal) });

    // Real course _id links
    const detailLinks = screen.getAllByRole('link', { name: 'View Course' });
    expect(detailLinks[0].getAttribute('href')).toBe('/courses/65f000000000000000000101');
    expect(detailLinks[1].getAttribute('href')).toBe('/courses/65f000000000000000000102');

    // Live categories + zero-count category + slug links
    const webCatLink = screen.getByRole('link', { name: /Web Development/i });
    expect(webCatLink.getAttribute('href')).toBe('/courses?category=web-development');
    expect(webCatLink.textContent).toContain('2 published courses');

    const cloudCatLink = screen.getByRole('link', { name: /Cloud and DevOps/i });
    expect(cloudCatLink.getAttribute('href')).toBe('/courses?category=cloud-devops');
    expect(cloudCatLink.textContent).toContain('0 published courses');

    // Existing major sections & navigation preserved; no mock sample wording
    expect(
      screen.getByText('Learn Smarter with Personalized Course Recommendations')
    ).toBeTruthy();
    expect(screen.getByText('Personalized Course Scoring')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Explore Courses/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'View All Courses' })).toBeTruthy();
    expect(screen.queryByText(/sample courses/i)).toBeNull();
  });

  it('displays honest empty states and handles API failures with retry without mock fallbacks', async () => {
    const coursesSpy = vi
      .spyOn(courseService, 'getPublishedCourses')
      .mockRejectedValueOnce({ status: 500, message: 'Courses failed to load.' })
      .mockResolvedValueOnce({
        courses: [],
        pagination: { page: 1, limit: 3, totalItems: 0, totalPages: 1 },
      });
    const categoriesSpy = vi
      .spyOn(courseService, 'getCategories')
      .mockRejectedValueOnce({ status: 500, message: 'Categories failed to load.' })
      .mockResolvedValueOnce([]);

    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Courses failed to load.')).toBeTruthy();
    });
    expect(screen.getByText('Categories failed to load.')).toBeTruthy();
    expect(
      screen.queryByText('Full-Stack MERN Engineering with Modern Patterns')
    ).toBeNull();

    // Retry both sections
    const retryButtons = screen.getAllByRole('button', { name: 'Try Again' });
    fireEvent.click(retryButtons[0]);
    fireEvent.click(retryButtons[1]);

    await waitFor(() => {
      expect(screen.getByText('No published courses yet.')).toBeTruthy();
    });
    expect(screen.getByText('No active categories yet.')).toBeTruthy();
    expect(coursesSpy).toHaveBeenCalledTimes(2);
    expect(categoriesSpy).toHaveBeenCalledTimes(2);
  });

  it('aborts in-flight requests on unmount and prevents stale responses from overwriting newer state', async () => {
    let capturedCourseSignal;
    let capturedCategorySignal;
    let rejectFirstCourse;

    vi.spyOn(courseService, 'getPublishedCourses')
      .mockImplementationOnce((_params, signal) => {
        capturedCourseSignal = signal;
        return new Promise((_resolve, reject) => {
          rejectFirstCourse = reject;
        });
      })
      .mockResolvedValueOnce({
        courses: SAMPLE_COURSES.slice(0, 1),
        pagination: { page: 1, limit: 3, totalItems: 1, totalPages: 1 },
      });

    vi.spyOn(courseService, 'getCategories').mockImplementationOnce(({ signal }) => {
      capturedCategorySignal = signal;
      return new Promise(() => {});
    });

    const { unmount } = render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    expect(capturedCourseSignal.aborted).toBe(false);
    expect(capturedCategorySignal.aborted).toBe(false);

    unmount();

    expect(capturedCourseSignal.aborted).toBe(true);
    expect(capturedCategorySignal.aborted).toBe(true);

    // Resolving/rejecting aborted promise after unmount must not throw or crash
    rejectFirstCourse({ name: 'CanceledError', code: 'ERR_CANCELED' });
  });

  it('ignores stale initial featured-course and category responses when a newer request resolves first', async () => {
    let resolveOldCourses;
    let resolveNewCourses;
    let resolveOldCategories;
    let resolveNewCategories;

    const coursesSpy = vi
      .spyOn(courseService, 'getPublishedCourses')
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveOldCourses = resolve;
          })
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveNewCourses = resolve;
          })
      );

    const categoriesSpy = vi
      .spyOn(courseService, 'getCategories')
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveOldCategories = resolve;
          })
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveNewCategories = resolve;
          })
      );

    render(
      <StrictMode>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </StrictMode>
    );

    expect(coursesSpy).toHaveBeenCalledTimes(2);
    expect(categoriesSpy).toHaveBeenCalledTimes(2);

    // Resolve newer requests first
    resolveNewCourses({
      courses: [SAMPLE_COURSES[1]],
      pagination: { page: 1, limit: 3, totalItems: 1, totalPages: 1 },
    });
    resolveNewCategories([SAMPLE_CATEGORIES[1]]);

    await waitFor(() => {
      expect(screen.getByText('Live Machine Learning')).toBeTruthy();
    });
    expect(screen.getByText('Cloud and DevOps')).toBeTruthy();

    // Resolve older requests afterward -> must NOT overwrite newer state
    resolveOldCourses({
      courses: [SAMPLE_COURSES[0]],
      pagination: { page: 1, limit: 3, totalItems: 1, totalPages: 1 },
    });
    resolveOldCategories([SAMPLE_CATEGORIES[0]]);

    await waitFor(() => {
      expect(screen.getByText('Live Machine Learning')).toBeTruthy();
    });
    expect(screen.queryByText('Live MERN Engineering')).toBeNull();
    expect(screen.getByText('Cloud and DevOps')).toBeTruthy();
    expect(screen.queryByText('Web Development')).toBeNull();
  });
});
