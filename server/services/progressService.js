import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import Progress from '../models/Progress.js';
import ApiError from '../utils/ApiError.js';

export const SAFE_PROGRESS_COURSE_FIELDS =
  'title slug level durationHours totalLessons isPublished category instructor';

export const SAFE_PROGRESS_COURSE_DETAIL_FIELDS =
  'title slug level durationHours totalLessons lessons isPublished category instructor';

export const SAFE_PROGRESS_ENROLLMENT_FIELDS =
  'status progressPercentage enrolledAt completedAt lastAccessedAt';

const isDuplicateKeyError = (error) =>
  error?.code === 11000 || error?.cause?.code === 11000;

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

export const computeProgressMetrics = (completedLessonIds = [], lessons = []) => {
  const courseLessons = Array.isArray(lessons) ? lessons : [];
  const validLessonIds = new Set(courseLessons.map((lesson) => String(lesson._id)));
  const totalLessons = courseLessons.length;

  const seen = new Set();
  const validCompletedIds = [];

  if (Array.isArray(completedLessonIds)) {
    for (const id of completedLessonIds) {
      if (!id) continue;
      const key = String(id);
      if (validLessonIds.has(key) && !seen.has(key)) {
        seen.add(key);
        validCompletedIds.push(key);
      }
    }
  }

  const uniqueCompletedLessons = validCompletedIds.length;
  const progressPercentage =
    totalLessons > 0
      ? Math.min(100, Math.max(0, Math.round((uniqueCompletedLessons / totalLessons) * 100)))
      : 0;

  return {
    validCompletedIds,
    uniqueCompletedLessons,
    totalLessonsSnapshot: totalLessons,
    progressPercentage,
  };
};

const formatSafeCourse = (course) => {
  if (!course) return null;
  return {
    _id: course._id,
    title: course.title,
    slug: course.slug,
    level: course.level,
    durationHours: course.durationHours,
    totalLessons: Array.isArray(course.lessons)
      ? course.lessons.length
      : (course.totalLessons ?? 0),
    isPublished: course.isPublished,
  };
};

const formatSafeEnrollment = (enrollment) => {
  if (!enrollment) return null;
  return {
    _id: enrollment._id,
    status: enrollment.status,
    progressPercentage: enrollment.progressPercentage,
    enrolledAt: enrollment.enrolledAt,
    completedAt: enrollment.completedAt,
    lastAccessedAt: enrollment.lastAccessedAt,
  };
};

const upsertProgressWithLesson = async ({
  studentId,
  courseId,
  enrollmentId,
  lessonId,
  totalLessons,
}) => {
  const filter = { student: studentId, course: courseId };
  const update = {
    $setOnInsert: {
      student: studentId,
      course: courseId,
      enrollment: enrollmentId,
    },
    $addToSet: { completedLessonIds: lessonId },
    $set: { totalLessonsSnapshot: totalLessons },
  };

  try {
    return await Progress.findOneAndUpdate(filter, update, {
      upsert: true,
      new: true,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return await Progress.findOneAndUpdate(
        filter,
        {
          $addToSet: { completedLessonIds: lessonId },
          $set: { totalLessonsSnapshot: totalLessons },
        },
        { new: true }
      );
    }
    throw error;
  }
};

export const listMyProgressService = async (
  studentId,
  { page = 1, limit = 12 } = {}
) => {
  const filter = { student: studentId };
  const skip = (page - 1) * limit;

  const [progressRecords, totalItems] = await Promise.all([
    Progress.find(filter)
      .populate({
        path: 'course',
        select: SAFE_PROGRESS_COURSE_FIELDS,
      })
      .populate({
        path: 'enrollment',
        select: SAFE_PROGRESS_ENROLLMENT_FIELDS,
      })
      .sort({ updatedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    Progress.countDocuments(filter),
  ]);

  const progress = progressRecords.map((record) => ({
    _id: record._id,
    course: record.course,
    enrollment: record.enrollment,
    completedLessonIds: Array.isArray(record.completedLessonIds)
      ? record.completedLessonIds.map((id) => String(id))
      : [],
    uniqueCompletedLessons: record.uniqueCompletedLessons ?? 0,
    totalLessonsSnapshot: record.totalLessonsSnapshot ?? 0,
    progressPercentage: record.progressPercentage ?? 0,
    lastCompletedAt: record.lastCompletedAt ?? null,
    updatedAt: record.updatedAt ?? null,
  }));

  return {
    progress,
    pagination: buildPaginationMeta(page, limit, totalItems),
  };
};

export const getCourseProgressService = async (studentId, courseId) => {
  const [course, enrollment, existingProgress] = await Promise.all([
    Course.findById(courseId).select(SAFE_PROGRESS_COURSE_DETAIL_FIELDS),
    Enrollment.findOne({ student: studentId, course: courseId }).select(
      SAFE_PROGRESS_ENROLLMENT_FIELDS
    ),
    Progress.findOne({ student: studentId, course: courseId }),
  ]);

  if (!course) {
    throw new ApiError(404, 'Course not found.', 'COURSE_NOT_FOUND');
  }

  if (!enrollment) {
    throw new ApiError(
      404,
      'Enrollment not found for this course.',
      'ENROLLMENT_NOT_FOUND'
    );
  }

  const metrics = computeProgressMetrics(
    existingProgress?.completedLessonIds || [],
    course.lessons || []
  );

  return {
    progress: {
      _id: existingProgress?._id ?? null,
      student: studentId,
      course: formatSafeCourse(course),
      enrollment: formatSafeEnrollment(enrollment),
      completedLessonIds: metrics.validCompletedIds,
      uniqueCompletedLessons: metrics.uniqueCompletedLessons,
      totalLessonsSnapshot: metrics.totalLessonsSnapshot,
      progressPercentage: metrics.progressPercentage,
      lastCompletedAt: existingProgress?.lastCompletedAt ?? null,
    },
  };
};

export const completeLessonService = async (studentId, courseId, lessonId) => {
  const [course, enrollment, existingBefore] = await Promise.all([
    Course.findById(courseId).select(SAFE_PROGRESS_COURSE_DETAIL_FIELDS),
    Enrollment.findOne({ student: studentId, course: courseId }),
    Progress.findOne({ student: studentId, course: courseId }).select(
      'completedLessonIds lastCompletedAt totalLessonsSnapshot'
    ),
  ]);

  if (!course) {
    throw new ApiError(404, 'Course not found.', 'COURSE_NOT_FOUND');
  }

  if (!enrollment) {
    throw new ApiError(
      404,
      'Enrollment not found for this course.',
      'ENROLLMENT_NOT_FOUND'
    );
  }

  if (enrollment.status === 'dropped') {
    throw new ApiError(
      409,
      'Cannot update progress for a dropped enrollment.',
      'ENROLLMENT_DROPPED'
    );
  }

  const courseLessons = Array.isArray(course.lessons) ? course.lessons : [];
  const lessonExists = courseLessons.some(
    (lesson) => String(lesson._id) === String(lessonId)
  );
  if (!lessonExists) {
    throw new ApiError(
      404,
      'Lesson not found in this course.',
      'LESSON_NOT_FOUND'
    );
  }

  const alreadyCompleted = Array.isArray(existingBefore?.completedLessonIds)
    ? existingBefore.completedLessonIds.some(
        (id) => String(id) === String(lessonId)
      )
    : false;

  const upserted = await upsertProgressWithLesson({
    studentId,
    courseId,
    enrollmentId: enrollment._id,
    lessonId,
    totalLessons: courseLessons.length,
  });

  let metrics = computeProgressMetrics(
    upserted?.completedLessonIds || [lessonId],
    courseLessons
  );

  // Prune removed/foreign lesson IDs atomically without overwriting concurrently added valid IDs.
  const rawCompletedCount = Array.isArray(upserted?.completedLessonIds)
    ? upserted.completedLessonIds.length
    : 0;
  if (rawCompletedCount > metrics.validCompletedIds.length) {
    const validLessonObjectIds = courseLessons.map((lesson) => lesson._id);
    await Progress.findOneAndUpdate(
      { _id: upserted._id },
      { $pull: { completedLessonIds: { $nin: validLessonObjectIds } } },
      { new: true }
    );
  }

  const now = new Date();
  const nextLastCompletedAt = alreadyCompleted
    ? (existingBefore?.lastCompletedAt ?? upserted?.lastCompletedAt ?? now)
    : now;

  let syncedProgress = await Progress.findOneAndUpdate(
    {
      _id: upserted._id,
      completedLessonIds: { $size: metrics.uniqueCompletedLessons },
    },
    {
      $set: {
        uniqueCompletedLessons: metrics.uniqueCompletedLessons,
        totalLessonsSnapshot: metrics.totalLessonsSnapshot,
        progressPercentage: metrics.progressPercentage,
        lastCompletedAt: nextLastCompletedAt,
      },
    },
    { new: true }
  );

  // If another concurrent completion added a lesson between upsert and sync,
  // re-read the authoritative document so Enrollment never regresses to a stale percentage.
  if (!syncedProgress && typeof Progress.findById === 'function') {
    const latestProgress = await Progress.findById(upserted._id);
    if (latestProgress) {
      metrics = computeProgressMetrics(
        latestProgress.completedLessonIds || [],
        courseLessons
      );
      syncedProgress = latestProgress;
    }
  }

  const nextStatus =
    metrics.progressPercentage === 100 && enrollment.status === 'active'
      ? 'completed'
      : enrollment.status;
  const nextCompletedAt =
    nextStatus === 'completed' ? (enrollment.completedAt ?? now) : enrollment.completedAt;

  const lessonCountChanged =
    typeof existingBefore?.totalLessonsSnapshot === 'number' &&
    existingBefore.totalLessonsSnapshot !== courseLessons.length;

  const enrollmentFilter = lessonCountChanged
    ? { _id: enrollment._id, student: studentId }
    : {
        _id: enrollment._id,
        student: studentId,
        progressPercentage: { $lte: metrics.progressPercentage },
      };

  let syncedEnrollment = await Enrollment.findOneAndUpdate(
    enrollmentFilter,
    {
      $set: {
        progressPercentage: metrics.progressPercentage,
        status: nextStatus,
        completedAt: nextCompletedAt ?? null,
        lastAccessedAt: now,
      },
    },
    { new: true }
  );

  // If a newer concurrent request already wrote a higher percentage,
  // read the latest Enrollment & Progress so we never return stale state.
  if (!syncedEnrollment) {
    if (typeof Enrollment.findById === 'function') {
      const latestEnrollment = await Enrollment.findById(enrollment._id);
      if (latestEnrollment) {
        syncedEnrollment = latestEnrollment;
      }
    }
    if (typeof Progress.findById === 'function') {
      const latestProgress = await Progress.findById(upserted._id);
      if (latestProgress) {
        metrics = computeProgressMetrics(
          latestProgress.completedLessonIds || [],
          courseLessons
        );
        syncedProgress = latestProgress;
      }
    }
  }

  return {
    alreadyCompleted,
    progress: {
      _id: syncedProgress?._id ?? upserted._id,
      student: studentId,
      course: formatSafeCourse(course),
      enrollment: formatSafeEnrollment(syncedEnrollment || enrollment),
      completedLessonIds: metrics.validCompletedIds,
      uniqueCompletedLessons: metrics.uniqueCompletedLessons,
      totalLessonsSnapshot: metrics.totalLessonsSnapshot,
      progressPercentage: metrics.progressPercentage,
      lastCompletedAt: syncedProgress?.lastCompletedAt ?? nextLastCompletedAt,
    },
  };
};
