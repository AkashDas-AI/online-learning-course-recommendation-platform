import mongoose from 'mongoose';
import env from '../config/env.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { comparePassword, hashPassword } from '../utils/password.js';
import { signAuthToken } from '../utils/token.js';

export const formatSafeUser = (userDoc) => ({
  id: String(userDoc._id),
  name: userDoc.name,
  email: userDoc.email,
  role: userDoc.role,
  skillLevel: userDoc.skillLevel,
  interests: Array.isArray(userDoc.interests) ? userDoc.interests : [],
  isActive: userDoc.isActive,
  termsAcceptedAt: userDoc.termsAcceptedAt || null,
  policyVersion: userDoc.policyVersion || null,
  createdAt: userDoc.createdAt,
});

export const registerUser = async ({
  name,
  email,
  password,
  skillLevel,
  interests,
  acceptedTerms,
}) => {
  const normalizedEmail = String(email).trim().toLowerCase();

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new ApiError(
      409,
      'An account with this email already exists.',
      'EMAIL_ALREADY_EXISTS'
    );
  }

  const passwordHash = await hashPassword(password);

  // Public registration always assigns 'student'; never accept privileged roles or confirmPassword
  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'student',
    tokenVersion: 0,
    termsAcceptedAt: acceptedTerms ? new Date() : null,
    policyVersion: acceptedTerms ? env.policyVersion : null,
    ...(skillLevel !== undefined ? { skillLevel } : {}),
    ...(Array.isArray(interests) ? { interests } : {}),
  });

  const token = signAuthToken(user);

  return {
    user: formatSafeUser(user),
    token,
  };
};

export const loginUser = async ({ email, password }) => {
  const normalizedEmail = String(email).trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail }).select(
    '+passwordHash'
  );

  if (!user || !user.isActive) {
    throw new ApiError(
      401,
      'Invalid email or password.',
      'INVALID_CREDENTIALS'
    );
  }

  const isPasswordValid = await comparePassword(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new ApiError(
      401,
      'Invalid email or password.',
      'INVALID_CREDENTIALS'
    );
  }

  const token = signAuthToken(user);

  return {
    user: formatSafeUser(user),
    token,
  };
};

export const revokeUserSessions = async (userId) => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return;
  }
  await User.findByIdAndUpdate(userId, { $inc: { tokenVersion: 1 } });
};

export const getAuthenticatedUserById = async (
  userId,
  expectedTokenVersion
) => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new ApiError(401, 'Authentication required.', 'UNAUTHORIZED');
  }

  const user = await User.findById(userId);
  if (!user || !user.isActive) {
    throw new ApiError(401, 'Authentication required.', 'UNAUTHORIZED');
  }

  if (
    typeof expectedTokenVersion === 'number' &&
    (user.tokenVersion ?? 0) !== expectedTokenVersion
  ) {
    throw new ApiError(401, 'Session has been revoked.', 'UNAUTHORIZED');
  }

  return formatSafeUser(user);
};
