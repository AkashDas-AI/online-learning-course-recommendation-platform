import jwt from 'jsonwebtoken';
import env from '../config/env.js';

export const signAuthToken = (user) => {
  const payload = {
    sub: String(user._id || user.id),
    role: user.role,
  };

  return jwt.sign(payload, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: env.jwtExpiresIn,
  });
};

export const verifyAuthToken = (token) => {
  return jwt.verify(token, env.jwtSecret, {
    algorithms: ['HS256'],
  });
};
