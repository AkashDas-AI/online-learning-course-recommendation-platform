import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const STATE_CHANGING_METHODS = new Set(['post', 'put', 'patch', 'delete']);

// In-memory CSRF token store (never persisted in localStorage/sessionStorage)
let inMemoryCsrfToken = null;

export const setCsrfToken = (token) => {
  inMemoryCsrfToken = typeof token === 'string' && token ? token : null;
};

export const getCsrfToken = () => inMemoryCsrfToken;

/**
 * Centralized Axios instance for REST API communication.
 * Uses HTTP-only cookie credentials and attaches X-CSRF-Token on mutations.
 */
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const method = (config.method || 'get').toLowerCase();
    if (STATE_CHANGING_METHODS.has(method) && inMemoryCsrfToken) {
      config.headers = config.headers || {};
      config.headers['X-CSRF-Token'] = inMemoryCsrfToken;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const normalizedError = {
      status: error.response?.status ?? null,
      message:
        error.response?.data?.message ||
        error.message ||
        'An unexpected network error occurred.',
      data: error.response?.data ?? null,
    };
    return Promise.reject(normalizedError);
  }
);

export default apiClient;
