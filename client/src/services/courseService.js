import apiClient from './apiClient';

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

export const normalizeCategory = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw._id || raw.id || '');
  if (!id || typeof raw.name !== 'string' || typeof raw.slug !== 'string') {
    return null;
  }
  return {
    _id: id,
    id,
    name: raw.name,
    slug: raw.slug,
    description: typeof raw.description === 'string' ? raw.description : '',
    publishedCourseCount:
      typeof raw.publishedCourseCount === 'number'
        ? raw.publishedCourseCount
        : 0,
  };
};

export const normalizeCourse = (raw) => {
  if (!raw || typeof raw !== 'object') return null;

  const categoryObj =
    raw.category && typeof raw.category === 'object' ? raw.category : null;
  const instructorObj =
    raw.instructor && typeof raw.instructor === 'object' ? raw.instructor : null;

  const categoryId = categoryObj?._id
    ? String(categoryObj._id)
    : typeof raw.category === 'string' && OBJECT_ID_REGEX.test(raw.category)
      ? raw.category
      : '';

  const instructorId = instructorObj?._id
    ? String(instructorObj._id)
    : typeof raw.instructor === 'string'
      ? raw.instructor
      : '';

  const lessons = Array.isArray(raw.lessons)
    ? [...raw.lessons]
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .map((lesson, idx) => ({
          id: String(lesson._id || lesson.id || idx),
          _id: lesson._id ? String(lesson._id) : undefined,
          title: lesson.title || `Lesson ${idx + 1}`,
          durationMinutes: lesson.durationMinutes ?? null,
          duration: lesson.duration || (lesson.durationMinutes ? `${lesson.durationMinutes}m` : ''),
          order: lesson.order ?? idx + 1,
          contentSummary: lesson.contentSummary || '',
        }))
    : [];

  return {
    id: String(raw._id || raw.id || ''),
    title: raw.title || 'Untitled Course',
    slug: raw.slug || '',
    description: raw.description || '',
    category: categoryObj ? categoryObj.name || 'General' : raw.category || 'General',
    categoryId,
    categorySlug: categoryObj
      ? categoryObj.slug || 'web-dev'
      : raw.categorySlug || 'web-dev',
    instructor: instructorObj
      ? instructorObj.name || 'Instructor'
      : raw.instructor || 'Instructor',
    instructorId,
    instructorEmail: instructorObj?.email || '',
    level: raw.level || 'Beginner',
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    durationHours: raw.durationHours ?? 0,
    totalLessons: raw.totalLessons ?? lessons.length,
    lessons,
    rating:
      typeof raw.averageRating === 'number'
        ? raw.averageRating
        : raw.rating ?? 0,
    reviewCount: raw.reviewCount ?? 0,
    isPublished: Boolean(raw.isPublished),
  };
};

export const buildCourseQueryParams = ({
  search = '',
  category = '',
  level = '',
  isPublished,
  sort = 'newest',
  page = 1,
  limit = 12,
} = {}) => {
  const params = {};

  const trimmedSearch = typeof search === 'string' ? search.trim() : '';
  if (trimmedSearch) {
    params.search = trimmedSearch;
  }

  if (category && category !== 'all') {
    params.category = category;
  }

  if (level && level !== 'All') {
    params.level = level;
  }

  if (typeof isPublished === 'boolean') {
    params.isPublished = isPublished;
  } else if (isPublished === 'true' || isPublished === 'false') {
    params.isPublished = isPublished === 'true';
  }

  if (sort) {
    params.sort = sort;
  }

  if (Number.isInteger(page) && page >= 1) {
    params.page = page;
  }

  if (Number.isInteger(limit) && limit >= 1 && limit <= 50) {
    params.limit = limit;
  }

  return params;
};

const DEFAULT_PAGINATION = (params) => ({
  page: params.page || 1,
  limit: params.limit || 12,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
});

export const courseService = {
  async getCategories({ signal } = {}) {
    const response = await apiClient.get('/categories', { signal });
    const rawCategories = response.data?.data?.categories;

    if (!Array.isArray(rawCategories)) {
      throw new Error('Received an unexpected categories response from the server.');
    }

    return rawCategories.map(normalizeCategory).filter(Boolean);
  },

  async getPublishedCourses(filters = {}, signal) {
    const params = buildCourseQueryParams(filters);
    const response = await apiClient.get('/courses', { params, signal });
    const payload = response.data?.data || {};

    return {
      courses: Array.isArray(payload.courses)
        ? payload.courses.map(normalizeCourse).filter(Boolean)
        : [],
      pagination: payload.pagination || DEFAULT_PAGINATION(params),
    };
  },

  async getPublishedCourseById(courseId, signal) {
    const response = await apiClient.get(`/courses/${courseId}`, { signal });
    const rawCourse = response.data?.data?.course ?? null;
    return normalizeCourse(rawCourse);
  },

  async getManagedCourses(filters = {}, signal) {
    const params = buildCourseQueryParams(filters);
    const response = await apiClient.get('/courses/manage', { params, signal });
    const payload = response.data?.data || {};

    return {
      courses: Array.isArray(payload.courses)
        ? payload.courses.map(normalizeCourse).filter(Boolean)
        : [],
      pagination: payload.pagination || DEFAULT_PAGINATION(params),
    };
  },

  async getManagedCourseById(courseId, signal) {
    const response = await apiClient.get(`/courses/manage/${courseId}`, {
      signal,
    });
    const rawCourse = response.data?.data?.course ?? null;
    return normalizeCourse(rawCourse);
  },

  async createCourse(courseData) {
    const response = await apiClient.post('/courses', courseData);
    const rawCourse = response.data?.data?.course ?? null;
    return normalizeCourse(rawCourse);
  },

  async updateCourse(courseId, courseData) {
    const response = await apiClient.patch(`/courses/${courseId}`, courseData);
    const rawCourse = response.data?.data?.course ?? null;
    return normalizeCourse(rawCourse);
  },

  async publishCourse(courseId) {
    const response = await apiClient.patch(`/courses/${courseId}/publish`);
    const rawCourse = response.data?.data?.course ?? null;
    return normalizeCourse(rawCourse);
  },

  async unpublishCourse(courseId) {
    const response = await apiClient.patch(`/courses/${courseId}/unpublish`);
    const rawCourse = response.data?.data?.course ?? null;
    return normalizeCourse(rawCourse);
  },

  async deleteCourse(courseId) {
    const response = await apiClient.delete(`/courses/${courseId}`);
    return response.data;
  },
};

export default courseService;
