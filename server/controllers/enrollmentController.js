import {
  createEnrollmentService,
  getMyEnrollmentByIdService,
  listMyEnrollmentsService,
} from '../services/enrollmentService.js';

export const createEnrollment = async (req, res, next) => {
  try {
    const enrollment = await createEnrollmentService(
      req.user.id,
      req.body.courseId
    );
    return res.status(201).json({
      success: true,
      message: 'Enrolled in course successfully.',
      data: { enrollment },
    });
  } catch (error) {
    return next(error);
  }
};

export const listMyEnrollments = async (req, res, next) => {
  try {
    const result = await listMyEnrollmentsService(req.user.id, req.query);
    return res.status(200).json({
      success: true,
      message: 'Enrollments retrieved.',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyEnrollmentById = async (req, res, next) => {
  try {
    const enrollment = await getMyEnrollmentByIdService(
      req.params.id,
      req.user.id
    );
    return res.status(200).json({
      success: true,
      message: 'Enrollment details retrieved.',
      data: { enrollment },
    });
  } catch (error) {
    return next(error);
  }
};
