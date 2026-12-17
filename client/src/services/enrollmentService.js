import apiClient from './apiClient';
import { normalizeCourse } from './courseService';

export const normalizeEnrollment = (raw) => {
  if (!raw || typeof raw !== 'object') return null;

  const courseObj =
    raw.course && typeof raw.course === 'object' ? raw.course : null;
  const studentObj =
    raw.student && typeof raw.student === 'object' ? raw.student : null;

  return {
    id: String(raw._id || raw.id || ''),
    studentId: studentObj
      ? String(studentObj._id || studentObj.id || '')
      : String(raw.student || ''),
    courseId: courseObj
      ? String(courseObj._id || courseObj.id || '')
      : String(raw.course || ''),
    course: courseObj ? normalizeCourse(courseObj) : null,
    status: raw.status || 'active',
    progressPercentage:
      typeof raw.progressPercentage === 'number' ? raw.progressPercentage : 0,
    enrolledAt: raw.enrolledAt || raw.createdAt || null,
    completedAt: raw.completedAt || null,
    lastAccessedAt: raw.lastAccessedAt || null,
  };
};

export const enrollmentService = {
  async enrollInCourse(courseId) {
    const response = await apiClient.post('/enrollments', { courseId });
    const rawEnrollment = response.data?.data?.enrollment ?? null;
    return normalizeEnrollment(rawEnrollment);
  },

  async getMyEnrollments({ status, page = 1, limit = 12 } = {}, signal) {
    const params = {};
    if (status) params.status = status;
    if (Number.isInteger(page) && page >= 1) params.page = page;
    if (Number.isInteger(limit) && limit >= 1 && limit <= 50) {
      params.limit = limit;
    }

    const response = await apiClient.get('/enrollments', { params, signal });
    const payload = response.data?.data || {};

    return {
      enrollments: Array.isArray(payload.enrollments)
        ? payload.enrollments.map(normalizeEnrollment).filter(Boolean)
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

  async findEnrollmentForCourse(courseId, signal) {
    if (!courseId) return null;
    const MAX_LOOKUP_PAGES = 20;
    let page = 1;
    let hasNextPage = true;

    while (hasNextPage && page <= MAX_LOOKUP_PAGES) {
      if (signal?.aborted) return null;
      const result = await enrollmentService.getMyEnrollments(
        { page, limit: 50 },
        signal
      );
      const match = result.enrollments.find(
        (item) => String(item.courseId) === String(courseId)
      );
      if (match) {
        return match;
      }
      hasNextPage =
        Boolean(result.pagination?.hasNextPage) &&
        result.enrollments.length > 0;
      page += 1;
    }

    return null;
  },
};

export default enrollmentService;
