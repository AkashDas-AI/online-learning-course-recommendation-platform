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
import { enrollmentService } from '../services/enrollmentService';
import { progressService } from '../services/progressService';
import { recommendationService } from '../services/recommendationService';
import { DashboardPage } from '../pages/DashboardPage';

const SAMPLE_ENROLLMENTS = [
  {
    id: 'enr-1',
    courseId: '65f000000000000000000101',
    status: 'active',
    progressPercentage: 100, // Must NOT count as completed unless status === 'completed'
    enrolledAt: '2026-12-10T10:00:00.000Z',
    course: {
      id: '65f000000000000000000101',
      title: 'Live MERN Engineering',
      description: 'MERN course.',
      category: 'Web Development',
      instructor: 'Ananya Sen',
      level: 'Intermediate',
      isPublished: true,
    },
  },
  {
    id: 'enr-2',
    courseId: '65f000000000000000000102',
    status: 'completed',
    progressPercentage: 100,
    enrolledAt: '2026-12-05T10:00:00.000Z',
    course: {
      id: '65f000000000000000000102',
      title: 'Database Design',
      description: 'MongoDB modeling.',
      category: 'Data',
      instructor: 'Rohan Das',
      level: 'Beginner',
      isPublished: true,
    },
  },
];

const SAMPLE_RECOMMENDATIONS = [
  {
    course: {
      id: '65f000000000000000000201',
      title: 'Cloud Deployment and Docker',
      description: 'Deploy Node and React apps.',
      category: 'Cloud and DevOps',
      instructor: 'Vikram Mehta',
      level: 'Advanced',
      durationHours: 18,
      rating: 4.9,
      reviewCount: 25,
    },
    score: 92,
    breakdown: {
      interestScore: 100,
      skillScore: 100,
      categoryScore: 100,
      tagScore: 80,
    },
    reasons: ['Matches your interests'],
    isColdStart: false,
  },
];

function renderDashboard(user = { id: 'stu-1', name: 'Student', role: 'student' }, wrapStrict = false) {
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
        <DashboardPage />
      </MemoryRouter>
    </AuthContext.Provider>
  );

  return render(wrapStrict ? <StrictMode>{tree}</StrictMode> : tree);
}

describe('DashboardPage Live Integration (Phase 9 Task 4)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('loads live enrollments, progress, recent activity, and recommendations with authoritative status & match scores', async () => {
    const enrSpy = vi
      .spyOn(enrollmentService, 'getMyEnrollments')
      .mockResolvedValueOnce({
        enrollments: [
          ...SAMPLE_ENROLLMENTS,
          {
            id: 'enr-3',
            courseId: '65f000000000000000000103',
            status: 'dropped',
            progressPercentage: 25,
            enrolledAt: '2026-12-01T10:00:00.000Z',
            course: {
              id: '65f000000000000000000103',
              title: 'Dropped Course',
              description: 'Dropped.',
              category: 'Data',
              instructor: 'Inst',
              level: 'Beginner',
              isPublished: true,
            },
          },
        ],
        pagination: {
          page: 1,
          limit: 50,
          totalItems: 55,
          totalPages: 2,
          hasNextPage: true,
        },
      });
    const progSpy = vi
      .spyOn(progressService, 'getMyProgress')
      .mockResolvedValueOnce({
        progress: [
          {
            id: 'prog-1',
            courseId: '65f000000000000000000101',
            course: { id: '65f000000000000000000101', title: 'Live MERN Engineering' },
            enrollment: { id: 'enr-1', status: 'active', progressPercentage: 50 },
            uniqueCompletedLessons: 2,
            totalLessonsSnapshot: 4,
            progressPercentage: 50,
            lastCompletedAt: '2026-12-17T12:00:00.000Z',
          },
          {
            id: 'prog-2',
            courseId: '65f000000000000000000102',
            course: { id: '65f000000000000000000102', title: 'Database Design' },
            enrollment: { id: 'enr-2', status: 'completed', progressPercentage: 100 },
            uniqueCompletedLessons: 1,
            totalLessonsSnapshot: 1,
            progressPercentage: 100,
            lastCompletedAt: '2026-12-16T12:00:00.000Z',
          },
        ],
        pagination: {
          page: 1,
          limit: 50,
          totalItems: 52,
          totalPages: 2,
          hasNextPage: true,
        },
      });
    const recSpy = vi
      .spyOn(recommendationService, 'getRecommendations')
      .mockResolvedValueOnce({
        recommendations: SAMPLE_RECOMMENDATIONS,
        meta: { limit: 2, count: 1, totalEligible: 1 },
      });

    renderDashboard();

    expect(screen.getByText('Loading your enrollments...')).toBeTruthy();
    expect(screen.getByText('Loading recommendations...')).toBeTruthy();

    await waitFor(() => {
      expect(screen.getAllByText('Live MERN Engineering').length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getAllByText('Database Design').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Cloud Deployment and Docker')).toBeTruthy();

    expect(enrSpy).toHaveBeenCalledWith(
      { page: 1, limit: 50 },
      expect.any(AbortSignal)
    );
    expect(progSpy).toHaveBeenCalledWith(
      { page: 1, limit: 50 },
      expect.any(AbortSignal)
    );
    expect(recSpy).toHaveBeenCalledWith(
      { limit: 2 },
      expect.any(AbortSignal)
    );

    // Real course _id links
    const courseLinks = screen.getAllByRole('link', { name: 'View Course' });
    expect(courseLinks.map((l) => l.getAttribute('href'))).toEqual([
      '/courses/65f000000000000000000101',
      '/courses/65f000000000000000000102',
      '/courses/65f000000000000000000103',
      '/courses/65f000000000000000000201',
    ]);

    // Authoritative counts (1 active excluding dropped, 1 completed) & bounded pagination helpers
    expect(screen.getByText('55')).toBeTruthy();
    expect(screen.getByText('1 active (first 50 loaded)')).toBeTruthy();
    expect(screen.getByText('From first 50 enrollments')).toBeTruthy();
    expect(screen.getByText('60%')).toBeTruthy(); // 3 / 5 lessons
    expect(screen.getByText('3 / 5 lessons (first 50 tracked)')).toBeTruthy();
    expect(screen.getByText('92/100')).toBeTruthy();

    // Live Recent Learning Activity (no Pending Phase 9 placeholders)
    expect(screen.queryByText('Pending Phase 9')).toBeNull();
    expect(screen.getByText(/Lesson completed • 2 \/ 4 lessons \(50%\)/i)).toBeTruthy();
    expect(screen.getByText(/Lesson completed • 1 \/ 1 lessons \(100%\)/i)).toBeTruthy();
  });

  it('handles API errors with retry and honest empty states including empty learning activity', async () => {
    const enrSpy = vi
      .spyOn(enrollmentService, 'getMyEnrollments')
      .mockRejectedValueOnce({ status: 500, message: 'Enrollment API down.' })
      .mockResolvedValueOnce({
        enrollments: [],
        pagination: { page: 1, limit: 50, totalItems: 0, totalPages: 1 },
      });
    const progSpy = vi
      .spyOn(progressService, 'getMyProgress')
      .mockRejectedValueOnce({ status: 500, message: 'Progress API down.' })
      .mockResolvedValueOnce({
        progress: [],
        pagination: { page: 1, limit: 50, totalItems: 0, totalPages: 1 },
      });
    const recSpy = vi
      .spyOn(recommendationService, 'getRecommendations')
      .mockRejectedValueOnce({ status: 500, message: 'Recs API down.' })
      .mockResolvedValueOnce({
        recommendations: [],
        meta: { limit: 2, count: 0, totalEligible: 0 },
      });

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText('Enrollment API down.')).toBeTruthy();
    });
    expect(screen.getByText('Recs API down.')).toBeTruthy();
    expect(screen.getByText('Progress API down.')).toBeTruthy();

    const retryButtons = screen.getAllByRole('button', { name: 'Try Again' });
    fireEvent.click(retryButtons[2]);
    fireEvent.click(retryButtons[1]);
    fireEvent.click(retryButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('No enrolled courses yet')).toBeTruthy();
    });
    expect(screen.getByText('No recommendations available')).toBeTruthy();
    expect(screen.getByText('No recent learning activity yet.')).toBeTruthy();
    expect(enrSpy).toHaveBeenCalledTimes(2);
    expect(progSpy).toHaveBeenCalledTimes(2);
    expect(recSpy).toHaveBeenCalledTimes(2);
  });

  it('skips student-only API calls for instructor/admin users', () => {
    const enrSpy = vi.spyOn(enrollmentService, 'getMyEnrollments');
    const progSpy = vi.spyOn(progressService, 'getMyProgress');
    const recSpy = vi.spyOn(recommendationService, 'getRecommendations');

    renderDashboard({ id: 'inst-1', name: 'Instructor', role: 'instructor' });

    expect(
      screen.getByText(/Enrollments and personalized course recommendations are student-specific/i)
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Manage Courses' }).getAttribute('href')).toBe(
      ROUTES.MANAGE_COURSES
    );
    expect(enrSpy).not.toHaveBeenCalled();
    expect(progSpy).not.toHaveBeenCalled();
    expect(recSpy).not.toHaveBeenCalled();
  });

  it('aborts in-flight requests on unmount and ignores stale responses', async () => {
    let resolveOldEnr;
    let resolveNewEnr;
    let resolveOldProg;
    let resolveNewProg;
    let resolveOldRec;
    let resolveNewRec;
    const signals = [];

    vi.spyOn(enrollmentService, 'getMyEnrollments')
      .mockImplementationOnce((_params, signal) => {
        signals.push(signal);
        return new Promise((resolve) => {
          resolveOldEnr = resolve;
        });
      })
      .mockImplementationOnce((_params, signal) => {
        signals.push(signal);
        return new Promise((resolve) => {
          resolveNewEnr = resolve;
        });
      });

    vi.spyOn(progressService, 'getMyProgress')
      .mockImplementationOnce((_params, signal) => {
        signals.push(signal);
        return new Promise((resolve) => {
          resolveOldProg = resolve;
        });
      })
      .mockImplementationOnce((_params, signal) => {
        signals.push(signal);
        return new Promise((resolve) => {
          resolveNewProg = resolve;
        });
      });

    vi.spyOn(recommendationService, 'getRecommendations')
      .mockImplementationOnce((_params, signal) => {
        signals.push(signal);
        return new Promise((resolve) => {
          resolveOldRec = resolve;
        });
      })
      .mockImplementationOnce((_params, signal) => {
        signals.push(signal);
        return new Promise((resolve) => {
          resolveNewRec = resolve;
        });
      });

    const { unmount } = renderDashboard(
      { id: 'stu-1', name: 'Student', role: 'student' },
      true
    );

    // StrictMode aborted the first mount signals (enrollments + progress + recommendations)
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(true);
    expect(signals[2].aborted).toBe(true);

    // Resolve newer requests first
    resolveNewEnr({
      enrollments: [SAMPLE_ENROLLMENTS[1]],
      pagination: { page: 1, limit: 50, totalItems: 1, totalPages: 1 },
    });
    resolveNewProg({
      progress: [],
      pagination: { page: 1, limit: 50, totalItems: 0, totalPages: 1 },
    });
    resolveNewRec({
      recommendations: SAMPLE_RECOMMENDATIONS,
      meta: { limit: 2, count: 1, totalEligible: 1 },
    });

    await waitFor(() => {
      expect(screen.getByText('Database Design')).toBeTruthy();
    });

    // Stale older response resolves late -> must not overwrite newer data
    resolveOldEnr({
      enrollments: [SAMPLE_ENROLLMENTS[0]],
      pagination: { page: 1, limit: 50, totalItems: 1, totalPages: 1 },
    });
    resolveOldProg({
      progress: [
        {
          id: 'prog-old',
          courseId: '65f000000000000000000101',
          uniqueCompletedLessons: 1,
          totalLessonsSnapshot: 2,
          progressPercentage: 50,
          lastCompletedAt: '2026-12-10T10:00:00.000Z',
        },
      ],
      pagination: { page: 1, limit: 50, totalItems: 1, totalPages: 1 },
    });
    resolveOldRec({ recommendations: [], meta: { limit: 2, count: 0, totalEligible: 0 } });

    await waitFor(() => {
      expect(screen.getByText('Database Design')).toBeTruthy();
    });
    expect(screen.queryByText('Live MERN Engineering')).toBeNull();
    expect(screen.getByText('Cloud Deployment and Docker')).toBeTruthy();
    expect(screen.getByText('0%')).toBeTruthy();

    unmount();
    expect(signals[3].aborted).toBe(true);
    expect(signals[4].aborted).toBe(true);
    expect(signals[5].aborted).toBe(true);
  });
});
