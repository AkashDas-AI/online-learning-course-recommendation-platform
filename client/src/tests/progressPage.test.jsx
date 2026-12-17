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
import { enrollmentService } from '../services/enrollmentService';
import { progressService } from '../services/progressService';
import { ProgressPage } from '../pages/ProgressPage';

const SAMPLE_PROGRESS = [
  {
    id: 'prog-1',
    courseId: 'c1',
    course: { id: 'c1', title: 'MERN Engineering', totalLessons: 4 },
    enrollment: {
      id: 'enr-1',
      status: 'active',
      progressPercentage: 50,
      lastAccessedAt: '2026-12-17T10:00:00.000Z',
    },
    completedLessonIds: ['l1', 'l2'],
    uniqueCompletedLessons: 2,
    totalLessonsSnapshot: 4,
    progressPercentage: 50,
    lastCompletedAt: '2026-12-17T10:00:00.000Z',
  },
  {
    id: 'prog-2',
    courseId: 'c2',
    course: { id: 'c2', title: 'React UI Systems', totalLessons: 3 },
    enrollment: {
      id: 'enr-2',
      status: 'completed',
      progressPercentage: 100,
      completedAt: '2026-12-16T10:00:00.000Z',
      lastAccessedAt: '2026-12-16T10:00:00.000Z',
    },
    completedLessonIds: ['l3', 'l4', 'l5'],
    uniqueCompletedLessons: 3,
    totalLessonsSnapshot: 3,
    progressPercentage: 100,
    lastCompletedAt: '2026-12-16T10:00:00.000Z',
  },
];

function renderProgressPage(
  user = { id: 'stu-1', name: 'Student One', role: 'student' },
  useStrictMode = false
) {
  const authValue = {
    user,
    isAuthenticated: Boolean(user),
    isLoading: false,
    error: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    clearError: vi.fn(),
  };

  const tree = (
    <AuthContext.Provider value={authValue}>
      <MemoryRouter>
        <ProgressPage />
      </MemoryRouter>
    </AuthContext.Provider>
  );

  return render(useStrictMode ? <StrictMode>{tree}</StrictMode> : tree);
}

describe('ProgressPage Live Integration (Phase 9 Task 3)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders loading, multiple courses with authoritative statuses, unstarted enrollments, and links', async () => {
    vi.spyOn(progressService, 'getMyProgress').mockResolvedValue({
      progress: SAMPLE_PROGRESS,
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 2,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
    vi.spyOn(enrollmentService, 'getMyEnrollments').mockResolvedValue({
      enrollments: [
        {
          id: 'enr-3',
          courseId: 'c3',
          status: 'active',
          progressPercentage: 0,
          course: { id: 'c3', title: 'Cloud Deployment', totalLessons: 5 },
        },
      ],
      pagination: { page: 1, limit: 50, totalItems: 1, totalPages: 1 },
    });

    renderProgressPage();
    expect(screen.getByText('Loading your learning progress...')).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByText('MERN Engineering')).toBeTruthy();
    });
    expect(screen.getByText('React UI Systems')).toBeTruthy();
    expect(screen.getByText('50%')).toBeTruthy();
    expect(screen.getByText('100%')).toBeTruthy();
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.getByText('5 / 7')).toBeTruthy();
    expect(screen.getByText('Cloud Deployment')).toBeTruthy();
    expect(screen.getByText('0 of 5 lessons completed (0%)')).toBeTruthy();

    const links = screen.getAllByRole('link');
    expect(links.some((a) => a.getAttribute('href') === '/courses/c1')).toBe(true);
    expect(links.some((a) => a.getAttribute('href') === '/courses/c2')).toBe(true);
    expect(links.some((a) => a.getAttribute('href') === '/courses/c3')).toBe(true);
  });

  it('renders honest empty state when no progress or enrollments exist', async () => {
    vi.spyOn(progressService, 'getMyProgress').mockResolvedValue({
      progress: [],
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
    vi.spyOn(enrollmentService, 'getMyEnrollments').mockResolvedValue({
      enrollments: [],
      pagination: { page: 1, limit: 50, totalItems: 0, totalPages: 1 },
    });

    renderProgressPage();

    await waitFor(() => {
      expect(screen.getByText('No learning progress yet')).toBeTruthy();
    });
    expect(screen.getByRole('link', { name: 'Browse Courses' }).getAttribute('href')).toBe(
      '/courses'
    );
  });

  it('handles API errors with retry and supports pagination navigation', async () => {
    const progressSpy = vi
      .spyOn(progressService, 'getMyProgress')
      .mockRejectedValueOnce({ status: 500, message: 'Server error loading progress' })
      .mockResolvedValueOnce({
        progress: [SAMPLE_PROGRESS[0]],
        pagination: {
          page: 1,
          limit: 10,
          totalItems: 12,
          totalPages: 2,
          hasNextPage: true,
          hasPrevPage: false,
        },
      })
      .mockResolvedValueOnce({
        progress: [SAMPLE_PROGRESS[1]],
        pagination: {
          page: 2,
          limit: 10,
          totalItems: 12,
          totalPages: 2,
          hasNextPage: false,
          hasPrevPage: true,
        },
      });
    vi.spyOn(enrollmentService, 'getMyEnrollments').mockResolvedValue({
      enrollments: [],
      pagination: { page: 1, limit: 50, totalItems: 0, totalPages: 1 },
    });

    renderProgressPage();

    await waitFor(() => {
      expect(screen.getByText('Server error loading progress')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));

    await waitFor(() => {
      expect(screen.getByText('MERN Engineering')).toBeTruthy();
    });
    expect(progressSpy).toHaveBeenNthCalledWith(
      2,
      { page: 1, limit: 10 },
      expect.any(AbortSignal)
    );

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => {
      expect(screen.getByText('React UI Systems')).toBeTruthy();
    });
    expect(progressSpy).toHaveBeenNthCalledWith(
      3,
      { page: 2, limit: 10 },
      expect.any(AbortSignal)
    );
  });

  it('skips student-only APIs for non-student users', async () => {
    const progressSpy = vi.spyOn(progressService, 'getMyProgress');
    const enrSpy = vi.spyOn(enrollmentService, 'getMyEnrollments');

    renderProgressPage({ id: 'inst-1', name: 'Instructor', role: 'instructor' });

    await waitFor(() => {
      expect(screen.getByText('Student progress only')).toBeTruthy();
    });
    expect(progressSpy).not.toHaveBeenCalled();
    expect(enrSpy).not.toHaveBeenCalled();
  });

  it('aborts in-flight requests on unmount and ignores stale responses in StrictMode', async () => {
    const signals = [];
    let resolveOld;
    let resolveNew;

    vi.spyOn(progressService, 'getMyProgress')
      .mockImplementationOnce((_params, signal) => {
        signals.push(signal);
        return new Promise((resolve) => {
          resolveOld = resolve;
        });
      })
      .mockImplementationOnce((_params, signal) => {
        signals.push(signal);
        return new Promise((resolve) => {
          resolveNew = resolve;
        });
      });

    vi.spyOn(enrollmentService, 'getMyEnrollments').mockResolvedValue({
      enrollments: [],
      pagination: { page: 1, limit: 50, totalItems: 0, totalPages: 1 },
    });

    const { unmount } = renderProgressPage(
      { id: 'stu-1', name: 'Student One', role: 'student' },
      true
    );

    expect(signals[0].aborted).toBe(true);

    resolveNew({
      progress: [SAMPLE_PROGRESS[1]],
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });

    await waitFor(() => {
      expect(screen.getByText('React UI Systems')).toBeTruthy();
    });

    resolveOld({
      progress: [SAMPLE_PROGRESS[0]],
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });

    await waitFor(() => {
      expect(screen.getByText('React UI Systems')).toBeTruthy();
    });
    expect(screen.queryByText('MERN Engineering')).toBeNull();

    unmount();
    expect(signals[1].aborted).toBe(true);
  });

  it('does not misclassify page-2+ Progress courses as 0% unstarted on page 1, clears stale cards on page change, and notes >50 enrollment cap', async () => {
    const page2Course = {
      id: 'prog-11',
      courseId: 'c11',
      course: { id: 'c11', title: 'Page 2 Course', totalLessons: 4 },
      enrollment: { id: 'enr-11', status: 'active', progressPercentage: 75 },
      completedLessonIds: ['l1', 'l2', 'l3'],
      uniqueCompletedLessons: 3,
      totalLessonsSnapshot: 4,
      progressPercentage: 75,
    };

    vi.spyOn(progressService, 'getMyProgress')
      .mockResolvedValueOnce({
        progress: [SAMPLE_PROGRESS[0]],
        pagination: {
          page: 1,
          limit: 10,
          totalItems: 11,
          totalPages: 2,
          hasNextPage: true,
          hasPrevPage: false,
        },
      })
      .mockResolvedValueOnce({
        progress: [page2Course],
        pagination: {
          page: 2,
          limit: 10,
          totalItems: 11,
          totalPages: 2,
          hasNextPage: false,
          hasPrevPage: true,
        },
      });

    vi.spyOn(enrollmentService, 'getMyEnrollments').mockResolvedValueOnce({
      enrollments: [
        // c1 is on page 1 of progress
        {
          id: 'enr-1',
          courseId: 'c1',
          status: 'active',
          progressPercentage: 50,
          course: { id: 'c1', title: 'MERN Engineering', totalLessons: 4 },
        },
        // c11 is on page 2 of progress -> must NOT appear as 0% unstarted on page 1
        {
          id: 'enr-11',
          courseId: 'c11',
          status: 'active',
          progressPercentage: 75,
          course: { id: 'c11', title: 'Page 2 Course', totalLessons: 4 },
        },
        // c12 has no progress yet -> should appear under 0% unstarted
        {
          id: 'enr-12',
          courseId: 'c12',
          status: 'active',
          progressPercentage: 0,
          course: { id: 'c12', title: 'Brand New Course', totalLessons: 3 },
        },
      ],
      pagination: {
        page: 1,
        limit: 50,
        totalItems: 55,
        totalPages: 2,
        hasNextPage: true,
        hasPrevPage: false,
      },
    });

    renderProgressPage();

    await waitFor(() => {
      expect(screen.getByText('MERN Engineering')).toBeTruthy();
    });
    expect(screen.getByText('Tracked Courses (Total)')).toBeTruthy();
    expect(screen.getByText('11')).toBeTruthy();
    expect(screen.queryByText('Page 2 Course')).toBeNull();
    expect(screen.getByText('Brand New Course')).toBeTruthy();
    expect(
      screen.getByText('Showing unstarted courses from your first 50 enrollments')
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => {
      expect(screen.getByText('Page 2 Course')).toBeTruthy();
    });
    expect(screen.queryByText('MERN Engineering')).toBeNull();
    expect(screen.queryByText('Brand New Course')).toBeNull();
  });
});
