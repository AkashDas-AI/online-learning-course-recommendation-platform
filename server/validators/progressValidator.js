import { body, param, query } from 'express-validator';

export const courseProgressParamValidation = [
  param('courseId')
    .isMongoId()
    .withMessage('Invalid course identifier.'),
];

export const completeLessonValidation = [
  param('courseId')
    .isMongoId()
    .withMessage('Invalid course identifier.'),
  param('lessonId')
    .isMongoId()
    .withMessage('Invalid lesson identifier.'),
  body().custom((value) => {
    if (value === undefined || value === null) return true;
    if (typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Request body must be a JSON object.');
    }
    const keys = Object.keys(value);
    if (keys.length > 0) {
      throw new Error(`Unexpected request field(s): ${keys.join(', ')}.`);
    }
    return true;
  }),
];

export const listProgressQueryValidation = [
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
