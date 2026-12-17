import { body, param, query } from 'express-validator';

const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const SORT_OPTIONS = [
  'newest',
  'popular',
  'rating',
  'duration-asc',
  'duration-desc',
];

export const courseIdParamValidation = [
  param('id')
    .isMongoId()
    .withMessage('Invalid course identifier.'),
];

export const listCoursesQueryValidation = [
  query('search')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Search query cannot exceed 100 characters.'),
  query('category')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 60 })
    .withMessage('Invalid category filter.'),
  query('level')
    .optional()
    .isIn(LEVELS)
    .withMessage(`Level must be one of: ${LEVELS.join(', ')}.`),
  query('sort')
    .optional()
    .isIn(SORT_OPTIONS)
    .withMessage(`Sort must be one of: ${SORT_OPTIONS.join(', ')}.`),
  query('page')
    .optional()
    .isInt({ min: 1, max: 1000 })
    .withMessage('Page must be a positive integer.')
    .toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be an integer between 1 and 50.')
    .toInt(),
];

export const manageCoursesQueryValidation = [
  ...listCoursesQueryValidation,
  query('isPublished')
    .optional()
    .isBoolean()
    .withMessage('isPublished must be a boolean.')
    .toBoolean(),
];

const lessonArrayValidation = (isOptional = false) => {
  const chain = body('lessons');
  return (isOptional ? chain.optional() : chain.optional())
    .isArray({ max: 100 })
    .withMessage('Lessons must be an array of up to 100 items.');
};

const commonLessonFieldValidations = [
  body('lessons.*.title')
    .trim()
    .notEmpty()
    .withMessage('Each lesson must have a title.')
    .isLength({ max: 150 })
    .withMessage('Lesson title cannot exceed 150 characters.'),
  body('lessons.*.durationMinutes')
    .isInt({ min: 1, max: 1000 })
    .withMessage('Lesson durationMinutes must be between 1 and 1000.')
    .toInt(),
  body('lessons.*.order')
    .isInt({ min: 1, max: 500 })
    .withMessage('Lesson order must be a positive integer.')
    .toInt(),
  body('lessons.*.contentSummary')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Lesson contentSummary cannot exceed 500 characters.'),
];

export const createCourseValidation = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Course title is required.')
    .isLength({ min: 3, max: 150 })
    .withMessage('Course title must be between 3 and 150 characters.'),
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Course description is required.')
    .isLength({ min: 10, max: 2000 })
    .withMessage('Course description must be between 10 and 2000 characters.'),
  body('category')
    .notEmpty()
    .withMessage('Course category is required.')
    .isMongoId()
    .withMessage('Category must be a valid category identifier.'),
  body('level')
    .optional()
    .isIn(LEVELS)
    .withMessage(`Level must be one of: ${LEVELS.join(', ')}.`),
  body('durationHours')
    .notEmpty()
    .withMessage('Course durationHours is required.')
    .isFloat({ min: 0, max: 1000 })
    .withMessage('durationHours must be between 0 and 1000.')
    .toFloat(),
  body('tags')
    .optional()
    .isArray({ max: 20 })
    .withMessage('Tags must be an array of up to 20 items.'),
  body('tags.*')
    .optional()
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Each tag must be a non-empty string.')
    .isLength({ max: 40 })
    .withMessage('Each tag cannot exceed 40 characters.'),
  lessonArrayValidation(true),
  ...commonLessonFieldValidations,
];

export const updateCourseValidation = [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 3, max: 150 })
    .withMessage('Course title must be between 3 and 150 characters.'),
  body('description')
    .optional()
    .trim()
    .isLength({ min: 10, max: 2000 })
    .withMessage('Course description must be between 10 and 2000 characters.'),
  body('category')
    .optional()
    .isMongoId()
    .withMessage('Category must be a valid category identifier.'),
  body('level')
    .optional()
    .isIn(LEVELS)
    .withMessage(`Level must be one of: ${LEVELS.join(', ')}.`),
  body('durationHours')
    .optional()
    .isFloat({ min: 0, max: 1000 })
    .withMessage('durationHours must be between 0 and 1000.')
    .toFloat(),
  body('tags')
    .optional()
    .isArray({ max: 20 })
    .withMessage('Tags must be an array of up to 20 items.'),
  body('tags.*')
    .optional()
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Each tag must be a non-empty string.')
    .isLength({ max: 40 })
    .withMessage('Each tag cannot exceed 40 characters.'),
  lessonArrayValidation(true),
  ...commonLessonFieldValidations,
];
