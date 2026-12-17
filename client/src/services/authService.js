import apiClient from './apiClient';

export const authService = {
  async register(userData) {
    const response = await apiClient.post('/auth/register', userData);
    return response.data?.data?.user ?? null;
  },

  async login(credentials) {
    const response = await apiClient.post('/auth/login', credentials);
    return response.data?.data?.user ?? null;
  },

  async logout() {
    const response = await apiClient.post('/auth/logout');
    return response.data;
  },

  async getCurrentUser() {
    const response = await apiClient.get('/auth/me');
    return response.data?.data?.user ?? null;
  },
};

export default authService;
