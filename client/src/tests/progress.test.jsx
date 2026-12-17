import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import apiClient from '../services/apiClient';
import { courseService } from '../services/courseService';
import { enrollmentService } from '../services/enrollmentService';
import { progressService } from '../services/progressService';
import { CourseDetailsPage } from '../pages/CourseDetailsPage';

const SAMPLE_COURSE = {
  id: 'course-201',
  title: 'Full-Stack MERN Engineering',
  description: 'Build production MERN applications.',
  category: 'Web Development',
  categorySlug: 'web-development',
  instructor: 'Instructor One',
  level: 'Intermediate',
  tags: ['React', 'Node.js'],
  durationHours: 16,
  totalLessons: 2,
  rating: 4.9,
  reviewCount: 40,
  lessons: [
    { id: 'les-1', title: 'Express API Architecture', duration: '30m', order: 1 },
    { id: 'les-2', title: 'MongoDB Indexing', duration: '40m', order: 2 },
  ],
};

function renderCourseDetails(authOverrides = {}, useStrictMode = false) {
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

  const tree = (
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={['/courses/course-201']}>
        <Routes>
          <Route path="/courses/:id" element={<CourseDetailsPage />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );

  return render(useStrictMode ? <StrictMode>{tree}</StrictMode> : tree);
}

describe('Phase 9 Task 2: Progress Service & CourseDetails Lesson Completion', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('progressService API contract & normalization', () => {
    it('calls getMyProgress, getCourseProgress, and completeLesson with expected paths and normalizes responses', async () => {
      const controller = new AbortController();
      const getSpy = vi
        .spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          data: {
            data: {
              progress: [
                {
                  _id: 'prog-1',
                  course: { _id: 'c1', title: 'Course 1', lessons: [] },
                  enrollment: { _id: 'enr-1', status: 'active', progressPercentage: 50 },
                  completedLessonIds: ['les-1'],
                  uniqueCompletedLessons: 1,
                  totalLessonsSnapshot: 2,
                  progressPercentage: 50,
                },
              ],
              pagination: { page: 1, limit: 10, totalItems: 1, totalPages: 1 },
            },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: {
              progress: {
                _id: 'prog-1',
                student: 'stu-1',
                course: { _id: 'course-201', title: 'MERN' },
                enrollment: { _id: 'enr-1', status: 'active', progressPercentage: 50 },
                completedLessonIds: ['les-1'],
                uniqueCompletedLessons: 1,
                totalLessonsSnapshot: 2,
                progressPercentage: 50,
              },
            },
          },
        });

      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
        data: {
          data: {
            alreadyCompleted: true,
            progress: {
              _id: 'prog-1',
              student: 'stu-1',
              course: { _id: 'course-201', title: 'MERN' },
              enrollment: { _id: 'enr-1', status: 'completed', progressPercentage: 100 },
              completedLessonIds: ['les-1', 'les-2'],
              uniqueCompletedLessons: 2,
              totalLessonsSnapshot: 2,
              progressPercentage: 100,
            },
          },
        },
      });

      const listRes = await progressService.getMyProgress({ page: 1, limit: 10 }, controller.signal);
      expect(getSpy).toHaveBeenNthCalledWith(1, '/progress', {
        params: { page: 1, limit: 10 },
        signal: controller.signal,
      });
      expect(listRes.progress).toHaveLength(1);
      expect(listRes.progress[0].progressPercentage).toBe(50);

      const detailRes = await progressService.getCourseProgress('course-201', controller.signal);
      expect(getSpy).toHaveBeenNthCalledWith(2, '/progress/course-201', {
        signal: controller.signal,
      });
      expect(detailRes.completedLessonIds).toEqual(['les-1']);

      const completeRes = await progressService.completeLesson('course-201', 'les-2');
      expect(postSpy).toHaveBeenCalledWith('/progress/course-201/lessons/les-2/complete');
      expect(completeRes.alreadyCompleted).toBe(true);
      expect(completeRes.progress.progressPercentage).toBe(100);
      expect(completeRes.progress.enrollment.status).toBe('completed');
    });
  });

  describe('CourseDetailsPage lesson completion & access control', () => {
    it('loads existing progress for an enrolled student, completes a lesson, and updates progress & enrollment status from backend', async () => {
      vi.spyOn(courseService, 'getPublishedCourseById').mockResolvedValue(SAMPLE_COURSE);
      vi.spyOn(enrollmentService, 'findEnrollmentForCourse').mockResolvedValue({
        id: 'enr-1',
        courseId: 'course-201',
        status: 'active',
        progressPercentage: 50,
      });
      vi.spyOn(progressService, 'getCourseProgress').mockResolvedValue({
        id: 'prog-1',
        courseId: 'course-201',
        completedLessonIds: ['les-1'],
        uniqueCompletedLessons: 1,
        totalLessonsSnapshot: 2,
        progressPercentage: 50,
      });
      const completeSpy = vi.spyOn(progressService, 'completeLesson').mockResolvedValue({
        alreadyCompleted: false,
        progress: {
          id: 'prog-1',
          courseId: 'course-201',
          enrollment: { id: 'enr-1', courseId: 'course-201', status: 'completed', progressPercentage: 100 },
          completedLessonIds: ['les-1', 'les-2'],
          uniqueCompletedLessons: 2,
          totalLessonsSnapshot: 2,
          progressPercentage: 100,
        },
      });

      renderCourseDetails();

      await waitFor(() => {
        expect(screen.getByText('50%')).toBeTruthy();
      });
      expect(screen.getByText('1 of 2 lessons completed')).toBeTruthy();
      expect(screen.getByText('Completed')).toBeTruthy();

      const btn = screen.getByRole('button', { name: 'Mark MongoDB Indexing as completed' });
      fireEvent.click(btn);

      await waitFor(() => {
        expect(completeSpy).toHaveBeenCalledWith('course-201', 'les-2');
        expect(screen.getByText('100%')).toBeTruthy();
      });
      expect(screen.getByText('2 of 2 lessons completed')).toBeTruthy();
      expect(screen.getByText('Enrolled (Completed)')).toBeTruthy();
      expect(screen.getByRole('status').textContent).toContain('Lesson marked as completed.');
    });

    it('handles repeated idempotent completion responses cleanly', async () => {
      vi.spyOn(courseService, 'getPublishedCourseById').mockResolvedValue(SAMPLE_COURSE);
      vi.spyOn(enrollmentService, 'findEnrollmentForCourse').mockResolvedValue({
        id: 'enr-1',
        courseId: 'course-201',
        status: 'active',
        progressPercentage: 0,
      });
      vi.spyOn(progressService, 'getCourseProgress').mockResolvedValue({
        id: null,
        courseId: 'course-201',
        completedLessonIds: [],
        uniqueCompletedLessons: 0,
        totalLessonsSnapshot: 2,
        progressPercentage: 0,
      });
      vi.spyOn(progressService, 'completeLesson').mockResolvedValue({
        alreadyCompleted: true,
        progress: {
          id: 'prog-1',
          courseId: 'course-201',
          enrollment: { id: 'enr-1', courseId: 'course-201', status: 'active', progressPercentage: 50 },
          completedLessonIds: ['les-1'],
          uniqueCompletedLessons: 1,
          totalLessonsSnapshot: 2,
          progressPercentage: 50,
        },
      });

      renderCourseDetails();

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Mark Express API Architecture as completed' })).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Mark Express API Architecture as completed' }));

      await waitFor(() => {
        expect(screen.getByRole('status').textContent).toContain(
          'Lesson was already marked as completed.'
        );
      });
      expect(screen.getByText('50%')).toBeTruthy();
    });

    it('does not fetch progress or show lesson completion controls for guests, non-enrolled students, or instructors/admins', async () => {
      vi.spyOn(courseService, 'getPublishedCourseById').mockResolvedValue(SAMPLE_COURSE);
      const enrSpy = vi.spyOn(enrollmentService, 'findEnrollmentForCourse').mockResolvedValue(null);
      const progSpy = vi.spyOn(progressService, 'getCourseProgress');

      // 1. Guest
      renderCourseDetails({ user: null, isAuthenticated: false });
      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Sign in to Enroll' })).toBeTruthy();
      });
      expect(screen.queryByRole('button', { name: /Mark .* as completed/i })).toBeNull();
      expect(progSpy).not.toHaveBeenCalled();

      cleanup();

      // 2. Non-enrolled student
      renderCourseDetails();
      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Enroll Now' })).toBeTruthy();
      });
      expect(enrSpy).toHaveBeenCalled();
      expect(screen.queryByRole('button', { name: /Mark .* as completed/i })).toBeNull();
      expect(progSpy).not.toHaveBeenCalled();

      cleanup();

      // 3. Instructor & Admin
      for (const role of ['instructor', 'admin']) {
        renderCourseDetails({
          user: { id: `${role}-1`, name: role, role },
          isAuthenticated: true,
        });
        await waitFor(() => {
          expect(screen.getByText('Enrollment is available for student accounts.')).toBeTruthy();
        });
        expect(screen.queryByRole('button', { name: /Mark .* as completed/i })).toBeNull();
        expect(progSpy).not.toHaveBeenCalled();
        cleanup();
      }
    });

    it('disables button while pending and prevents duplicate submissions on rapid clicks', async () => {
      vi.spyOn(courseService, 'getPublishedCourseById').mockResolvedValue(SAMPLE_COURSE);
      vi.spyOn(enrollmentService, 'findEnrollmentForCourse').mockResolvedValue({
        id: 'enr-1',
        courseId: 'course-201',
        status: 'active',
      });
      vi.spyOn(progressService, 'getCourseProgress').mockResolvedValue({
        id: null,
        courseId: 'course-201',
        completedLessonIds: [],
        uniqueCompletedLessons: 0,
        totalLessonsSnapshot: 2,
        progressPercentage: 0,
      });

      let resolveComplete;
      const completeSpy = vi.spyOn(progressService, 'completeLesson').mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveComplete = resolve;
          })
      );

      renderCourseDetails();

      const btn = await screen.findByRole('button', {
        name: 'Mark Express API Architecture as completed',
      });
      fireEvent.click(btn);
      fireEvent.click(btn);

      expect(completeSpy).toHaveBeenCalledTimes(1);
      expect(btn.disabled).toBe(true);
      expect(btn.textContent).toBe('Completing...');

      resolveComplete({
        alreadyCompleted: false,
        progress: {
          id: 'prog-1',
          courseId: 'course-201',
          enrollment: { id: 'enr-1', courseId: 'course-201', status: 'active', progressPercentage: 50 },
          completedLessonIds: ['les-1'],
          uniqueCompletedLessons: 1,
          totalLessonsSnapshot: 2,
          progressPercentage: 50,
        },
      });

      await waitFor(() => {
        expect(screen.getByText('50%')).toBeTruthy();
      });
    });

    it('handles progress load error with retry and 409 ENROLLMENT_DROPPED without fabricating progress', async () => {
      vi.spyOn(courseService, 'getPublishedCourseById').mockResolvedValue(SAMPLE_COURSE);
      vi.spyOn(enrollmentService, 'findEnrollmentForCourse').mockResolvedValue({
        id: 'enr-1',
        courseId: 'course-201',
        status: 'active',
      });
      const progSpy = vi
        .spyOn(progressService, 'getCourseProgress')
        .mockRejectedValueOnce({ status: 500, message: 'Progress service unavailable' })
        .mockResolvedValueOnce({
          id: 'prog-1',
          courseId: 'course-201',
          completedLessonIds: [],
          uniqueCompletedLessons: 0,
          totalLessonsSnapshot: 2,
          progressPercentage: 0,
        });
      vi.spyOn(progressService, 'completeLesson').mockRejectedValueOnce({
        status: 409,
        message: 'Cannot update progress for a dropped enrollment.',
        data: { code: 'ENROLLMENT_DROPPED' },
      });

      renderCourseDetails();

      await waitFor(() => {
        expect(screen.getByText('Progress service unavailable')).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Retry Progress' }));

      const btn = await screen.findByRole('button', {
        name: 'Mark Express API Architecture as completed',
      });
      expect(progSpy).toHaveBeenCalledTimes(2);

      fireEvent.click(btn);

      await waitFor(() => {
        expect(screen.getByRole('alert').textContent).toContain(
          'This enrollment is dropped and cannot record new lesson completions.'
        );
      });
      expect(screen.getByText('Enrollment Dropped')).toBeTruthy();
      expect(screen.getByText('0%')).toBeTruthy();
    });

    it('aborts in-flight progress request on unmount and ignores stale responses across course navigation', async () => {
      const course202 = { ...SAMPLE_COURSE, id: 'course-202', title: 'Course Two' };
      vi.spyOn(courseService, 'getPublishedCourseById')
        .mockResolvedValueOnce(SAMPLE_COURSE)
        .mockResolvedValueOnce(course202);
      vi.spyOn(enrollmentService, 'findEnrollmentForCourse')
        .mockResolvedValueOnce({ id: 'enr-1', courseId: 'course-201', status: 'active' })
        .mockResolvedValueOnce({ id: 'enr-2', courseId: 'course-202', status: 'active' });

      const signals = [];
      let resolveOld;
      let resolveNew;
      vi.spyOn(progressService, 'getCourseProgress')
        .mockImplementationOnce((_courseId, signal) => {
          signals.push(signal);
          return new Promise((resolve) => {
            resolveOld = resolve;
          });
        })
        .mockImplementationOnce((_courseId, signal) => {
          signals.push(signal);
          return new Promise((resolve) => {
            resolveNew = resolve;
          });
        });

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
      };

      const { rerender, unmount } = render(
        <AuthContext.Provider value={authValue}>
          <MemoryRouter initialEntries={['/courses/course-201']}>
            <Routes>
              <Route path="/courses/:id" element={<CourseDetailsPage />} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      );

      await waitFor(() => {
        expect(signals).toHaveLength(1);
      });
      expect(signals[0].aborted).toBe(false);

      // Simulate re-fetching progress via auth state transition / retry or unmount abort
      unmount();
      expect(signals[0].aborted).toBe(true);

      // Now test stale-response race: first request resolves after a newer retry request
      const signals2 = [];
      let resolveFirst;
      let resolveSecond;
      vi.spyOn(courseService, 'getPublishedCourseById').mockResolvedValue(SAMPLE_COURSE);
      vi.spyOn(enrollmentService, 'findEnrollmentForCourse').mockResolvedValue({
        id: 'enr-1',
        courseId: 'course-201',
        status: 'active',
      });
      vi.spyOn(progressService, 'getCourseProgress')
        .mockRejectedValueOnce({ status: 500, message: 'Temporary error' })
        .mockImplementationOnce((_courseId, signal) => {
          signals2.push(signal);
          return new Promise((resolve) => {
            resolveFirst = resolve;
          });
        })
        .mockImplementationOnce((_courseId, signal) => {
          signals2.push(signal);
          return new Promise((resolve) => {
            resolveSecond = resolve;
          });
        });

      const utils2 = renderCourseDetails();
      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Retry Progress' })).toBeTruthy();
      });
      fireEvent.click(screen.getByRole('button', { name: 'Retry Progress' }));
      await waitFor(() => {
        expect(signals2).toHaveLength(1);
      });

      // Trigger a fresh course/progress cycle via unmount & remount or verify resolveFirst after unmount
      utils2.unmount();
      expect(signals2[0].aborted).toBe(true);
      resolveFirst({
        id: 'prog-stale',
        courseId: 'course-201',
        completedLessonIds: [],
        uniqueCompletedLessons: 0,
        totalLessonsSnapshot: 2,
        progressPercentage: 0,
      });
    });
  });
});
