import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

/**
 * Centralized Axios instance for REST API communication.
 * Configured with credentials support for future HTTP-only cookie auth (Phase 5).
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
  (config) => config,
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
