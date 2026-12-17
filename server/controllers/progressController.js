import {
  completeLessonService,
  getCourseProgressService,
  listMyProgressService,
} from '../services/progressService.js';

export const listMyProgress = async (req, res, next) => {
  try {
    const result = await listMyProgressService(req.user.id, req.query);
    return res.status(200).json({
      success: true,
      message: 'Progress summaries retrieved.',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const getCourseProgress = async (req, res, next) => {
  try {
    const result = await getCourseProgressService(
      req.user.id,
      req.params.courseId
    );
    return res.status(200).json({
      success: true,
      message: 'Course progress retrieved.',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const completeLesson = async (req, res, next) => {
  try {
    const result = await completeLessonService(
      req.user.id,
      req.params.courseId,
      req.params.lessonId
    );
    return res.status(200).json({
      success: true,
      message: result.alreadyCompleted
        ? 'Lesson was already marked as completed.'
        : 'Lesson marked as completed.',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};
