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

describe('DashboardPage Live Integration (Data Readiness Task 4)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('loads live enrollments and recommendations, preserves authoritative status & match scores, and shows honest Phase 9 placeholders', async () => {
    const enrSpy = vi
      .spyOn(enrollmentService, 'getMyEnrollments')
      .mockResolvedValueOnce({
        enrollments: SAMPLE_ENROLLMENTS,
        pagination: { page: 1, limit: 50, totalItems: 2, totalPages: 1 },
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
      expect(screen.getByText('Live MERN Engineering')).toBeTruthy();
    });
    expect(screen.getByText('Database Design')).toBeTruthy();
    expect(screen.getByText('Cloud Deployment and Docker')).toBeTruthy();

    expect(enrSpy).toHaveBeenCalledWith(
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
      '/courses/65f000000000000000000201',
    ]);

    // Authoritative counts & match score
    expect(screen.getByText('2')).toBeTruthy(); // Enrolled Courses
    expect(screen.getByText('1')).toBeTruthy(); // Completed Courses (status === 'completed' only)
    expect(screen.getByText('92/100')).toBeTruthy();
    expect(screen.getByText('92/100 Match')).toBeTruthy();

    // Honest Phase 9 placeholders (zero fabricated progress/activities)
    expect(screen.getAllByText('Pending Phase 9')).toHaveLength(2);
    expect(screen.queryByText(/Mock Preview/i)).toBeNull();
    expect(screen.getByText('My Enrolled Courses')).toBeTruthy();
    expect(screen.getByText('Top Recommendations')).toBeTruthy();
    expect(screen.getByText('Recent Learning Activity')).toBeTruthy();
  });

  it('handles API errors with retry and empty states honestly without mock fallbacks', async () => {
    const enrSpy = vi
      .spyOn(enrollmentService, 'getMyEnrollments')
      .mockRejectedValueOnce({ status: 500, message: 'Enrollment API down.' })
      .mockResolvedValueOnce({
        enrollments: [],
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

    const retryButtons = screen.getAllByRole('button', { name: 'Try Again' });
    fireEvent.click(retryButtons[0]);
    fireEvent.click(retryButtons[1]);

    await waitFor(() => {
      expect(screen.getByText('No enrolled courses yet')).toBeTruthy();
    });
    expect(screen.getByText('No recommendations available')).toBeTruthy();
    expect(enrSpy).toHaveBeenCalledTimes(2);
    expect(recSpy).toHaveBeenCalledTimes(2);
  });

  it('skips student-only API calls for instructor/admin users', () => {
    const enrSpy = vi.spyOn(enrollmentService, 'getMyEnrollments');
    const recSpy = vi.spyOn(recommendationService, 'getRecommendations');

    renderDashboard({ id: 'inst-1', name: 'Instructor', role: 'instructor' });

    expect(
      screen.getByText(/Enrollments and personalized course recommendations are student-specific/i)
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Manage Courses' }).getAttribute('href')).toBe(
      ROUTES.MANAGE_COURSES
    );
    expect(enrSpy).not.toHaveBeenCalled();
    expect(recSpy).not.toHaveBeenCalled();
  });

  it('aborts in-flight requests on unmount and ignores stale responses', async () => {
    let resolveOldEnr;
    let resolveNewEnr;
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

    // StrictMode aborted the first mount signals (enrollments + recommendations)
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(true);

    // Resolve newer requests first
    resolveNewEnr({
      enrollments: [SAMPLE_ENROLLMENTS[1]],
      pagination: { page: 1, limit: 50, totalItems: 1, totalPages: 1 },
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
    resolveOldRec({ recommendations: [], meta: { limit: 2, count: 0, totalEligible: 0 } });

    await waitFor(() => {
      expect(screen.getByText('Database Design')).toBeTruthy();
    });
    expect(screen.queryByText('Live MERN Engineering')).toBeNull();
    expect(screen.getByText('Cloud Deployment and Docker')).toBeTruthy();

    unmount();
    expect(signals[2].aborted).toBe(true);
    expect(signals[3].aborted).toBe(true);
  });
});
