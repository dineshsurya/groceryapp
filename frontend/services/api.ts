import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const api = axios.create({
  baseURL: `${BACKEND_URL}/api`,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Auth APIs
export const authAPI = {
  register: (email: string, password: string, name: string) =>
    api.post('/auth/register', { email, password, name }),
  
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
  
  getMe: () => api.get('/auth/me'),
};

// Household APIs
export const householdAPI = {
  create: (name: string) => api.post('/households/create', { name }),
  
  join: (household_id: string) => api.post('/households/join', { household_id }),
  
  getMy: () => api.get('/households/my'),
};

// Items APIs
export const itemsAPI = {
  add: (itemData: any) => api.post('/items/add', itemData),
  
  getAll: () => api.get('/items/household'),
  
  update: (itemId: string, itemData: any) => api.put(`/items/${itemId}`, itemData),
  
  delete: (itemId: string) => api.delete(`/items/${itemId}`),
  
  getExpiring: () => api.get('/items/expiring'),
  
  getLowStock: () => api.get('/items/low-stock'),
};

// Categories API
export const categoriesAPI = {
  getAll: () => api.get('/categories'),
};

// AI API
export const aiAPI = {
  getShoppingSuggestions: (additionalContext?: string) =>
    api.post('/ai/shopping-suggestions', { additional_context: additionalContext }),
};

export default api;
