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
import apiClient from '../services/apiClient';
import { recommendationService } from '../services/recommendationService';
import { ProtectedRoute } from '../routes/ProtectedRoute';
import { Sidebar } from '../components/layout/Sidebar';
import { RecommendationsPage } from '../pages/RecommendationsPage';

const SAMPLE_REC_1 = {
  course: {
    id: 'c-101',
    title: 'Express REST Architecture',
    description: 'Build scalable Express APIs.',
    category: 'Backend Engineering',
    instructor: 'Ananya Sen',
    level: 'Intermediate',
    durationHours: 12,
    rating: 4.9,
    reviewCount: 40,
  },
  score: 92,
  breakdown: {
    interestScore: 100,
    skillScore: 100,
    categoryScore: 100,
    tagScore: 80,
  },
  reasons: ['Matches your interests', 'Suitable for your skill level'],
  isColdStart: false,
};

const SAMPLE_REC_2 = {
  course: {
    id: 'c-102',
    title: 'React Fundamentals',
    description: '',
    category: '',
    instructor: '',
    level: 'Beginner',
    durationHours: 0,
    rating: 0,
    reviewCount: 0,
  },
  score: 65,
  breakdown: {
    interestScore: 50,
    skillScore: 65,
    categoryScore: 0,
    tagScore: 100,
  },
  reasons: ['Includes tags related to your learning preferences'],
  isColdStart: false,
};

function renderRecommendations() {
  return render(
    <MemoryRouter initialEntries={[ROUTES.RECOMMENDATIONS]}>
      <Routes>
        <Route path={ROUTES.RECOMMENDATIONS} element={<RecommendationsPage />} />
        <Route path={ROUTES.COURSES} element={<div>Catalog Page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('Frontend Recommendations Integration (Phase 8 Task 3)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('recommendationService', () => {
    it('fetches recommendations with limit and signal, normalizes response, and propagates errors', async () => {
      const controller = new AbortController();
      const getSpy = vi
        .spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          data: {
            success: true,
            data: {
              recommendations: [
                {
                  course: {
                    _id: 'c-101',
                    title: 'Express REST Architecture',
                    category: { _id: 'cat1', name: 'Backend Engineering', slug: 'backend' },
                    instructor: { _id: 'inst1', name: 'Ananya Sen' },
                    level: 'Intermediate',
                    durationHours: 12,
                    averageRating: 4.9,
                    reviewCount: 40,
                    isPublished: true,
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
              ],
              meta: { limit: 5, count: 1, totalEligible: 3 },
            },
          },
        })
        .mockRejectedValueOnce({ status: 500, message: 'Server error.' });

      const result = await recommendationService.getRecommendations(
        { limit: 5 },
        controller.signal
      );

      expect(getSpy).toHaveBeenCalledWith('/recommendations', {
        params: { limit: 5 },
        signal: controller.signal,
      });
      expect(result.recommendations[0]).toMatchObject({
        score: 92,
        isColdStart: false,
        reasons: ['Matches your interests'],
        breakdown: {
          interestScore: 100,
          skillScore: 100,
          categoryScore: 100,
          tagScore: 80,
        },
      });
      expect(result.meta.totalEligible).toBe(3);

      await expect(
        recommendationService.getRecommendations()
      ).rejects.toMatchObject({ status: 500, message: 'Server error.' });
    });
  });

  describe('RecommendationsPage UI', () => {
    it('renders loading, preserves backend ranking order, displays match score, expandable breakdown/reasons, and handles missing metadata', async () => {
      vi.spyOn(recommendationService, 'getRecommendations').mockResolvedValueOnce({
        recommendations: [SAMPLE_REC_1, SAMPLE_REC_2],
        meta: { limit: 10, count: 2, totalEligible: 2 },
      });

      renderRecommendations();
      expect(screen.getByText('Finding recommendations for you...')).toBeTruthy();

      await waitFor(() => {
        expect(screen.getByText('Express REST Architecture')).toBeTruthy();
      });
      expect(screen.getByText('React Fundamentals')).toBeTruthy();

      // Ranking order preserved
      const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
      expect(headings).toEqual(['Express REST Architecture', 'React Fundamentals']);

      // Match score & course link
      expect(screen.getByText('92/100 Match')).toBeTruthy();
      expect(screen.getAllByRole('link', { name: 'View Course' })[0].getAttribute('href')).toBe(
        '/courses/c-101'
      );

      // Expand explainability section on first card
      const toggleButtons = screen.getAllByRole('button', {
        name: /Why this course is recommended/i,
      });
      expect(toggleButtons[0].getAttribute('aria-expanded')).toBe('false');
      fireEvent.click(toggleButtons[0]);
      expect(toggleButtons[0].getAttribute('aria-expanded')).toBe('true');

      expect(screen.getByText('Matches your interests')).toBeTruthy();
      expect(screen.getByText('Suitable for your skill level')).toBeTruthy();
      expect(screen.getByRole('progressbar', { name: 'Interest match' }).getAttribute('aria-valuenow')).toBe('100');
      expect(screen.getByRole('progressbar', { name: 'Tag match' }).getAttribute('aria-valuenow')).toBe('80');
    });

    it('communicates cold-start recommendations honestly without personalized match claims', async () => {
      vi.spyOn(recommendationService, 'getRecommendations').mockResolvedValueOnce({
        recommendations: [
          {
            course: SAMPLE_REC_1.course,
            score: 0,
            breakdown: {
              interestScore: 0,
              skillScore: 0,
              categoryScore: 0,
              tagScore: 0,
            },
            reasons: ['Popular published course (add interests or categories for personalized ranking)'],
            isColdStart: true,
          },
        ],
        meta: { limit: 10, count: 1, totalEligible: 1 },
      });

      renderRecommendations();
      await waitFor(() => {
        expect(screen.getByText('General Catalog Recommendations')).toBeTruthy();
      });
      expect(screen.getByText('Catalog Pick')).toBeTruthy();
      expect(screen.getByText(/Match score: 0\/100/i)).toBeTruthy();
    });

    it('renders empty state with Browse Courses link and handles 401, 403, 500 + retry, and stale responses', async () => {
      let resolveSlow;
      const slowPromise = new Promise((resolve) => {
        resolveSlow = resolve;
      });

      const spy = vi
        .spyOn(recommendationService, 'getRecommendations')
        .mockRejectedValueOnce({ status: 401, message: 'Unauthorized' })
        .mockRejectedValueOnce({ status: 403, message: 'Forbidden' })
        .mockResolvedValueOnce({
          recommendations: [],
          meta: { limit: 10, count: 0, totalEligible: 0 },
        })
        .mockImplementationOnce(() => slowPromise) // Top 5 slow
        .mockResolvedValueOnce({
          recommendations: [SAMPLE_REC_2],
          meta: { limit: 20, count: 1, totalEligible: 1 },
        }); // Top 20 fast

      renderRecommendations();

      await waitFor(() => {
        expect(screen.getByText(/session has expired/i)).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
      await waitFor(() => {
        expect(screen.getByText(/student accounts only/i)).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
      await waitFor(() => {
        expect(screen.getByText('No recommendations available right now')).toBeTruthy();
      });
      expect(screen.getByRole('link', { name: 'Browse Courses' }).getAttribute('href')).toBe(
        ROUTES.COURSES
      );

      // Stale response check across limit changes
      fireEvent.change(screen.getByLabelText('Show:'), { target: { value: '5' } });
      fireEvent.change(screen.getByLabelText('Show:'), { target: { value: '20' } });

      await waitFor(() => {
        expect(screen.getByText('React Fundamentals')).toBeTruthy();
      });

      resolveSlow({
        recommendations: [SAMPLE_REC_1],
        meta: { limit: 5, count: 1, totalEligible: 1 },
      });
      await waitFor(() => {
        expect(screen.getByText('React Fundamentals')).toBeTruthy();
      });
      expect(screen.queryByText('Express REST Architecture')).toBeNull();
      expect(spy).toHaveBeenCalledTimes(5);
    });

    it('enforces student-only route protection and sidebar link visibility', () => {
      const renderGuard = (authValue) =>
        render(
          <AuthContext.Provider value={authValue}>
            <MemoryRouter initialEntries={[ROUTES.RECOMMENDATIONS]}>
              {authValue.isAuthenticated && <Sidebar isOpen onClose={vi.fn()} />}
              <Routes>
                <Route element={<ProtectedRoute allowedRoles={['student']} />}>
                  <Route path={ROUTES.RECOMMENDATIONS} element={<div>Student Recommendations</div>} />
                </Route>
                <Route path={ROUTES.LOGIN} element={<div>Login Page</div>} />
              </Routes>
            </MemoryRouter>
          </AuthContext.Provider>
        );

      renderGuard({ isAuthenticated: false, isLoading: false, user: null });
      expect(screen.getByText('Login Page')).toBeTruthy();
      cleanup();

      renderGuard({
        isAuthenticated: true,
        isLoading: false,
        user: { id: 'i1', name: 'Inst', email: 'i@example.com', role: 'instructor' },
        logout: vi.fn(),
      });
      expect(screen.getByText('Access Denied')).toBeTruthy();
      expect(screen.queryByText('Recommendations')).toBeNull();
      cleanup();

      renderGuard({
        isAuthenticated: true,
        isLoading: false,
        user: { id: 's1', name: 'Stu', email: 's@example.com', role: 'student' },
        logout: vi.fn(),
      });
      expect(screen.getByText('Student Recommendations')).toBeTruthy();
      expect(screen.getAllByText('Recommendations').length).toBeGreaterThan(0);
    });
  });
});
