import apiClient from './apiClient';
import { normalizeCourse } from './courseService';
import { normalizeEnrollment } from './enrollmentService';

export const normalizeProgress = (raw) => {
  if (!raw || typeof raw !== 'object') return null;

  const courseObj =
    raw.course && typeof raw.course === 'object' ? raw.course : null;
  const enrollmentObj =
    raw.enrollment && typeof raw.enrollment === 'object'
      ? raw.enrollment
      : null;

  return {
    id: raw._id || raw.id ? String(raw._id || raw.id) : null,
    studentId: raw.student ? String(raw.student) : '',
    courseId: courseObj
      ? String(courseObj._id || courseObj.id || '')
      : String(raw.course || ''),
    course: courseObj ? normalizeCourse(courseObj) : null,
    enrollment: enrollmentObj ? normalizeEnrollment(enrollmentObj) : null,
    completedLessonIds: Array.isArray(raw.completedLessonIds)
      ? raw.completedLessonIds.map((id) => String(id))
      : [],
    uniqueCompletedLessons:
      typeof raw.uniqueCompletedLessons === 'number'
        ? raw.uniqueCompletedLessons
        : 0,
    totalLessonsSnapshot:
      typeof raw.totalLessonsSnapshot === 'number'
        ? raw.totalLessonsSnapshot
        : 0,
    progressPercentage:
      typeof raw.progressPercentage === 'number' ? raw.progressPercentage : 0,
    lastCompletedAt: raw.lastCompletedAt || null,
    updatedAt: raw.updatedAt || null,
  };
};

export const progressService = {
  async getMyProgress({ page = 1, limit = 12 } = {}, signal) {
    const params = {};
    if (Number.isInteger(page) && page >= 1) params.page = page;
    if (Number.isInteger(limit) && limit >= 1 && limit <= 50) {
      params.limit = limit;
    }

    const response = await apiClient.get('/progress', { params, signal });
    const payload = response.data?.data || {};

    return {
      progress: Array.isArray(payload.progress)
        ? payload.progress.map(normalizeProgress).filter(Boolean)
        : [],
      pagination: payload.pagination || {
        page: params.page || 1,
        limit: params.limit || 12,
        totalItems: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    };
  },

  async getCourseProgress(courseId, signal) {
    const response = await apiClient.get(
      `/progress/${encodeURIComponent(courseId)}`,
      { signal }
    );
    const rawProgress = response.data?.data?.progress ?? null;
    return normalizeProgress(rawProgress);
  },

  async completeLesson(courseId, lessonId) {
    const response = await apiClient.post(
      `/progress/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(
        lessonId
      )}/complete`
    );
    const payload = response.data?.data || {};
    return {
      alreadyCompleted: Boolean(payload.alreadyCompleted),
      progress: normalizeProgress(payload.progress ?? null),
    };
  },
};

export default progressService;
