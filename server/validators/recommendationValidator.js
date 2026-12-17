import { query } from 'express-validator';

const ALLOWED_QUERY_PARAMS = new Set(['limit']);

export const getRecommendationsQueryValidation = [
  query().custom((value) => {
    const keys = Object.keys(value || {});
    const unexpected = keys.filter((key) => !ALLOWED_QUERY_PARAMS.has(key));
    if (unexpected.length > 0) {
      throw new Error(
        `Unexpected query parameter(s): ${unexpected.join(', ')}.`
      );
    }
    return true;
  }),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be an integer between 1 and 50.')
    .toInt(),
];
