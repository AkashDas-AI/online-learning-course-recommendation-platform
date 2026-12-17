import { body, param, query } from 'express-validator';

const ENROLLMENT_STATUSES = ['active', 'completed', 'dropped'];
const ALLOWED_CREATE_FIELDS = new Set(['courseId']);

export const enrollmentIdParamValidation = [
  param('id')
    .isMongoId()
    .withMessage('Invalid enrollment identifier.'),
];

export const createEnrollmentValidation = [
  body().custom((value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Request body must be a JSON object.');
    }
    const unexpectedKeys = Object.keys(value).filter(
      (key) => !ALLOWED_CREATE_FIELDS.has(key)
    );
    if (unexpectedKeys.length > 0) {
      throw new Error(
        `Unexpected request field(s): ${unexpectedKeys.join(', ')}.`
      );
    }
    return true;
  }),
  body('courseId')
    .notEmpty()
    .withMessage('Course identifier is required.')
    .isString()
    .trim()
    .isMongoId()
    .withMessage('Invalid course identifier.'),
];

export const listEnrollmentsQueryValidation = [
  query('status')
    .optional()
    .isIn(ENROLLMENT_STATUSES)
    .withMessage(
      `Status must be one of: ${ENROLLMENT_STATUSES.join(', ')}.`
    ),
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
