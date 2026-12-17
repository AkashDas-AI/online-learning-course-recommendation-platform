import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import ApiError from '../utils/ApiError.js';

export const SAFE_ENROLLMENT_COURSE_FIELDS =
  'title slug description level durationHours totalLessons averageRating reviewCount isPublished category instructor';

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

const isDuplicateKeyError = (error) =>
  error?.code === 11000 || error?.cause?.code === 11000;

export const createEnrollmentService = async (studentId, courseId) => {
  const course = await Course.findById(courseId).select('_id isPublished');

  if (!course || !course.isPublished) {
    throw new ApiError(
      404,
      'Course not found or unavailable for enrollment.',
      'COURSE_NOT_FOUND'
    );
  }

  const existing = await Enrollment.findOne({
    student: studentId,
    course: courseId,
  }).select('_id');

  if (existing) {
    throw new ApiError(
      409,
      'You are already enrolled in this course.',
      'ALREADY_ENROLLED'
    );
  }

  let enrollment;
  try {
    enrollment = await Enrollment.create({
      student: studentId,
      course: courseId,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new ApiError(
        409,
        'You are already enrolled in this course.',
        'ALREADY_ENROLLED'
      );
    }
    throw error;
  }

  if (enrollment && typeof enrollment.populate === 'function') {
    await enrollment.populate({
      path: 'course',
      select: SAFE_ENROLLMENT_COURSE_FIELDS,
    });
  }

  return enrollment;
};

export const listMyEnrollmentsService = async (
  studentId,
  { status, page = 1, limit = 12 } = {}
) => {
  const filter = { student: studentId };
  if (status) {
    filter.status = status;
  }

  const skip = (page - 1) * limit;

  const [enrollments, totalItems] = await Promise.all([
    Enrollment.find(filter)
      .populate({
        path: 'course',
        select: SAFE_ENROLLMENT_COURSE_FIELDS,
      })
      .sort({ enrolledAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    Enrollment.countDocuments(filter),
  ]);

  return {
    enrollments,
    pagination: buildPaginationMeta(page, limit, totalItems),
  };
};

export const getMyEnrollmentByIdService = async (enrollmentId, studentId) => {
  const enrollment = await Enrollment.findOne({
    _id: enrollmentId,
    student: studentId,
  }).populate({
    path: 'course',
    select: SAFE_ENROLLMENT_COURSE_FIELDS,
  });

  if (!enrollment) {
    throw new ApiError(404, 'Enrollment not found.', 'ENROLLMENT_NOT_FOUND');
  }

  return enrollment;
};
