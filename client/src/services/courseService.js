import apiClient from './apiClient';

export const normalizeCourse = (raw) => {
  if (!raw || typeof raw !== 'object') return null;

  const categoryObj =
    raw.category && typeof raw.category === 'object' ? raw.category : null;
  const instructorObj =
    raw.instructor && typeof raw.instructor === 'object' ? raw.instructor : null;

  const lessons = Array.isArray(raw.lessons)
    ? [...raw.lessons]
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .map((lesson, idx) => ({
          id: String(lesson._id || lesson.id || idx),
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
    categorySlug: categoryObj
      ? categoryObj.slug || 'web-dev'
      : raw.categorySlug || 'web-dev',
    instructor: instructorObj
      ? instructorObj.name || 'Instructor'
      : raw.instructor || 'Instructor',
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

export const courseService = {
  async getPublishedCourses(filters = {}, signal) {
    const params = buildCourseQueryParams(filters);
    const response = await apiClient.get('/courses', { params, signal });
    const payload = response.data?.data || {};

    return {
      courses: Array.isArray(payload.courses)
        ? payload.courses.map(normalizeCourse).filter(Boolean)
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

  async getPublishedCourseById(courseId, signal) {
    const response = await apiClient.get(`/courses/${courseId}`, { signal });
    const rawCourse = response.data?.data?.course ?? null;
    return normalizeCourse(rawCourse);
  },
};

export default courseService;
