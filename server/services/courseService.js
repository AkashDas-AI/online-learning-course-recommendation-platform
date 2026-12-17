import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Category from '../models/Category.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import Progress from '../models/Progress.js';
import ApiError from '../utils/ApiError.js';

const SORT_MAP = {
  newest: { createdAt: -1 },
  popular: { reviewCount: -1, averageRating: -1 },
  rating: { averageRating: -1, reviewCount: -1 },
  'duration-asc': { durationHours: 1 },
  'duration-desc': { durationHours: -1 },
};

const ALLOWED_UPDATE_FIELDS = [
  'title',
  'description',
  'category',
  'level',
  'tags',
  'durationHours',
  'lessons',
];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const generateSlugBase = (title) => {
  const base = String(title)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return base || 'course';
};

export const generateUniqueCourseSlug = async (title) => {
  const base = generateSlugBase(title);
  const existing = await Course.findOne({ slug: base }).select('_id');
  if (!existing) {
    return base;
  }
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base}-${suffix}`;
};

const resolveCategoryFilter = async (categoryParam) => {
  if (!categoryParam) return null;
  if (mongoose.Types.ObjectId.isValid(categoryParam)) {
    return categoryParam;
  }
  const found = await Category.findOne({
    slug: String(categoryParam).trim().toLowerCase(),
  }).select('_id');
  return found ? found._id : new mongoose.Types.ObjectId();
};

const assertValidCategoryExists = async (categoryId) => {
  const category = await Category.findById(categoryId).select('_id isActive');
  if (!category || category.isActive === false) {
    throw new ApiError(
      400,
      'Selected category does not exist or is inactive.',
      'INVALID_CATEGORY'
    );
  }
  return category;
};

const assertCourseOwnership = (course, actor) => {
  if (actor.role === 'admin') {
    return;
  }
  const instructorId = String(course.instructor?._id || course.instructor);
  if (instructorId !== String(actor.id)) {
    throw new ApiError(
      403,
      'You do not have permission to manage this course.',
      'FORBIDDEN'
    );
  }
};

const buildPaginationMeta = (page, limit, totalItems) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / limit));
  return {
    page,
    limit,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
};

export const listPublishedCoursesService = async ({
  search,
  category,
  level,
  sort = 'newest',
  page = 1,
  limit = 12,
}) => {
  const filter = { isPublished: true };

  if (category) {
    filter.category = await resolveCategoryFilter(category);
  }
  if (level) {
    filter.level = level;
  }
  if (search) {
    const safeRegex = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [
      { title: safeRegex },
      { description: safeRegex },
      { tags: safeRegex },
    ];
  }

  const sortOrder = SORT_MAP[sort] || SORT_MAP.newest;
  const skip = (page - 1) * limit;

  const [courses, totalItems] = await Promise.all([
    Course.find(filter)
      .populate('category', 'name slug')
      .populate('instructor', 'name')
      .sort(sortOrder)
      .skip(skip)
      .limit(limit),
    Course.countDocuments(filter),
  ]);

  return {
    courses,
    pagination: buildPaginationMeta(page, limit, totalItems),
  };
};

export const getPublishedCourseByIdService = async (courseId) => {
  const course = await Course.findOne({ _id: courseId, isPublished: true })
    .populate('category', 'name slug')
    .populate('instructor', 'name');

  if (!course) {
    throw new ApiError(404, 'Course not found.', 'COURSE_NOT_FOUND');
  }

  return course;
};

export const listManagedCoursesService = async (
  actor,
  { search, category, level, isPublished, sort = 'newest', page = 1, limit = 12 }
) => {
  const filter = {};

  if (actor.role !== 'admin') {
    filter.instructor = actor.id;
  }
  if (typeof isPublished === 'boolean') {
    filter.isPublished = isPublished;
  }
  if (category) {
    filter.category = await resolveCategoryFilter(category);
  }
  if (level) {
    filter.level = level;
  }
  if (search) {
    const safeRegex = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [
      { title: safeRegex },
      { description: safeRegex },
      { tags: safeRegex },
    ];
  }

  const sortOrder = SORT_MAP[sort] || SORT_MAP.newest;
  const skip = (page - 1) * limit;

  const [courses, totalItems] = await Promise.all([
    Course.find(filter)
      .populate('category', 'name slug')
      .populate('instructor', 'name email')
      .sort(sortOrder)
      .skip(skip)
      .limit(limit),
    Course.countDocuments(filter),
  ]);

  return {
    courses,
    pagination: buildPaginationMeta(page, limit, totalItems),
  };
};

export const getManagedCourseByIdService = async (courseId, actor) => {
  const course = await Course.findById(courseId)
    .populate('category', 'name slug')
    .populate('instructor', 'name email');

  if (!course) {
    throw new ApiError(404, 'Course not found.', 'COURSE_NOT_FOUND');
  }

  assertCourseOwnership(course, actor);
  return course;
};

export const createCourseService = async (payload, actor) => {
  await assertValidCategoryExists(payload.category);
  const slug = await generateUniqueCourseSlug(payload.title);

  const lessons = Array.isArray(payload.lessons) ? payload.lessons : [];
  const tags = Array.isArray(payload.tags)
    ? payload.tags.map((t) => String(t).trim()).filter(Boolean)
    : [];

  // Always assign instructor from authenticated user and start unpublished
  const course = await Course.create({
    title: payload.title,
    slug,
    description: payload.description,
    category: payload.category,
    instructor: actor.id,
    level: payload.level || 'Beginner',
    tags,
    durationHours: payload.durationHours,
    lessons,
    totalLessons: lessons.length,
    isPublished: false,
  });

  return course;
};

export const updateCourseService = async (courseId, payload, actor) => {
  const course = await Course.findById(courseId);
  if (!course) {
    throw new ApiError(404, 'Course not found.', 'COURSE_NOT_FOUND');
  }

  assertCourseOwnership(course, actor);

  if (payload.category !== undefined) {
    await assertValidCategoryExists(payload.category);
  }

  for (const field of ALLOWED_UPDATE_FIELDS) {
    if (payload[field] !== undefined) {
      if (field === 'tags' && Array.isArray(payload.tags)) {
        course.tags = payload.tags.map((t) => String(t).trim()).filter(Boolean);
      } else {
        course[field] = payload[field];
      }
    }
  }

  if (payload.lessons !== undefined && Array.isArray(payload.lessons)) {
    if (course.isPublished && payload.lessons.length === 0) {
      throw new ApiError(
        400,
        'Published courses must contain at least one lesson.',
        'PUBLISH_REQUIREMENTS_NOT_MET'
      );
    }
    course.totalLessons = payload.lessons.length;
  }

  await course.save();
  return course;
};

export const publishCourseService = async (courseId, actor) => {
  const course = await Course.findById(courseId);
  if (!course) {
    throw new ApiError(404, 'Course not found.', 'COURSE_NOT_FOUND');
  }

  assertCourseOwnership(course, actor);

  if (!Array.isArray(course.lessons) || course.lessons.length === 0) {
    throw new ApiError(
      400,
      'Course must have at least one lesson before publishing.',
      'PUBLISH_REQUIREMENTS_NOT_MET'
    );
  }

  course.isPublished = true;
  await course.save();
  return course;
};

export const unpublishCourseService = async (courseId, actor) => {
  const course = await Course.findById(courseId);
  if (!course) {
    throw new ApiError(404, 'Course not found.', 'COURSE_NOT_FOUND');
  }

  assertCourseOwnership(course, actor);

  course.isPublished = false;
  await course.save();
  return course;
};

export const deleteCourseService = async (courseId, actor) => {
  const course = await Course.findById(courseId);
  if (!course) {
    throw new ApiError(404, 'Course not found.', 'COURSE_NOT_FOUND');
  }

  assertCourseOwnership(course, actor);

  const [hasEnrollment, hasProgress] = await Promise.all([
    Enrollment.exists({ course: courseId }),
    Progress.exists({ course: courseId }),
  ]);

  if (hasEnrollment || hasProgress) {
    throw new ApiError(
      409,
      'Cannot delete a course with existing student enrollments or progress records. Unpublish the course instead.',
      'COURSE_HAS_DEPENDENCIES'
    );
  }

  await Course.findByIdAndDelete(courseId);
};
