import apiClient, { getCsrfToken, setCsrfToken } from './apiClient';

export const ensureCsrfToken = async () => {
  const existing = getCsrfToken();
  if (existing) {
    return existing;
  }

  const response = await apiClient.get('/auth/csrf');
  const issuedToken = response.data?.data?.csrfToken ?? null;
  setCsrfToken(issuedToken);
  return issuedToken;
};

export const authService = {
  async register(userData) {
    await ensureCsrfToken();
    const response = await apiClient.post('/auth/register', userData);
    if (response.data?.data?.csrfToken) {
      setCsrfToken(response.data.data.csrfToken);
    }
    return response.data?.data?.user ?? null;
  },

  async login(credentials) {
    await ensureCsrfToken();
    const response = await apiClient.post('/auth/login', credentials);
    if (response.data?.data?.csrfToken) {
      setCsrfToken(response.data.data.csrfToken);
    }
    return response.data?.data?.user ?? null;
  },

  async logout() {
    try {
      await ensureCsrfToken();
      const response = await apiClient.post('/auth/logout');
      return response.data;
    } finally {
      setCsrfToken(null);
    }
  },

  async getCurrentUser() {
    const response = await apiClient.get('/auth/me');
    return response.data?.data?.user ?? null;
  },
};

export default authService;
