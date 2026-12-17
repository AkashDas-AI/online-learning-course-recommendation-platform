import {
  createCourseService,
  deleteCourseService,
  getManagedCourseByIdService,
  getPublishedCourseByIdService,
  listManagedCoursesService,
  listPublishedCoursesService,
  publishCourseService,
  unpublishCourseService,
  updateCourseService,
} from '../services/courseService.js';

export const listPublishedCourses = async (req, res, next) => {
  try {
    const result = await listPublishedCoursesService(req.query);
    return res.status(200).json({
      success: true,
      message: 'Published courses retrieved.',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const getPublishedCourseById = async (req, res, next) => {
  try {
    const course = await getPublishedCourseByIdService(req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Course details retrieved.',
      data: { course },
    });
  } catch (error) {
    return next(error);
  }
};

export const listManagedCourses = async (req, res, next) => {
  try {
    const result = await listManagedCoursesService(req.user, req.query);
    return res.status(200).json({
      success: true,
      message: 'Managed courses retrieved.',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const getManagedCourseById = async (req, res, next) => {
  try {
    const course = await getManagedCourseByIdService(req.params.id, req.user);
    return res.status(200).json({
      success: true,
      message: 'Managed course details retrieved.',
      data: { course },
    });
  } catch (error) {
    return next(error);
  }
};

export const createCourse = async (req, res, next) => {
  try {
    const course = await createCourseService(req.body, req.user);
    return res.status(201).json({
      success: true,
      message: 'Course created successfully.',
      data: { course },
    });
  } catch (error) {
    return next(error);
  }
};

export const updateCourse = async (req, res, next) => {
  try {
    const course = await updateCourseService(req.params.id, req.body, req.user);
    return res.status(200).json({
      success: true,
      message: 'Course updated successfully.',
      data: { course },
    });
  } catch (error) {
    return next(error);
  }
};

export const publishCourse = async (req, res, next) => {
  try {
    const course = await publishCourseService(req.params.id, req.user);
    return res.status(200).json({
      success: true,
      message: 'Course published successfully.',
      data: { course },
    });
  } catch (error) {
    return next(error);
  }
};

export const unpublishCourse = async (req, res, next) => {
  try {
    const course = await unpublishCourseService(req.params.id, req.user);
    return res.status(200).json({
      success: true,
      message: 'Course unpublished successfully.',
      data: { course },
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteCourse = async (req, res, next) => {
  try {
    await deleteCourseService(req.params.id, req.user);
    return res.status(200).json({
      success: true,
      message: 'Course deleted successfully.',
      data: null,
    });
  } catch (error) {
    return next(error);
  }
};
