import { body } from 'express-validator';
import {
  evaluatePasswordPolicy,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../utils/passwordPolicy.js';

export const registerValidation = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required.')
    .isLength({ min: 2, max: 80 })
    .withMessage('Name must be between 2 and 80 characters.'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required.')
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .isString()
    .withMessage('Password is required.')
    .isLength({ min: PASSWORD_MIN_LENGTH, max: PASSWORD_MAX_LENGTH })
    .withMessage(
      `Password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters.`
    )
    .custom((value) => {
      const { isValid, checks } = evaluatePasswordPolicy(value);
      if (!checks.notCommon) {
        throw new Error('This password is too common. Choose a stronger password.');
      }
      if (!isValid) {
        throw new Error(
          'Password must include uppercase, lowercase, a number, and a special character.'
        );
      }
      return true;
    }),
  body('confirmPassword')
    .isString()
    .withMessage('Password confirmation is required.')
    .notEmpty()
    .withMessage('Password confirmation is required.')
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error('Passwords do not match.');
      }
      return true;
    }),
  body('acceptedTerms')
    .custom((value) => value === true)
    .withMessage('You must accept the Terms of Service and Privacy Policy.'),
  body('skillLevel')
    .optional()
    .isIn(['Beginner', 'Intermediate', 'Advanced'])
    .withMessage('Skill level must be Beginner, Intermediate, or Advanced.'),
  body('interests')
    .optional()
    .isArray({ max: 15 })
    .withMessage('Interests must be an array of up to 15 items.'),
  body('interests.*')
    .optional()
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Each interest must be a non-empty string.'),
];

export const loginValidation = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required.')
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .isString()
    .notEmpty()
    .withMessage('Password is required.'),
];
