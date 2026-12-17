import { loginUser, registerUser } from '../services/authService.js';
import { clearAuthCookie, setAuthCookie } from '../utils/cookie.js';

export const register = async (req, res, next) => {
  try {
    const { name, email, password, skillLevel, interests } = req.body;
    const { user, token } = await registerUser({
      name,
      email,
      password,
      skillLevel,
      interests,
    });

    setAuthCookie(res, token);

    return res.status(201).json({
      success: true,
      message: 'Registration successful.',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const { user, token } = await loginUser({ email, password });

    setAuthCookie(res, token);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
};

export const logout = (_req, res) => {
  clearAuthCookie(res);

  return res.status(200).json({
    success: true,
    message: 'Logout successful.',
    data: null,
  });
};
