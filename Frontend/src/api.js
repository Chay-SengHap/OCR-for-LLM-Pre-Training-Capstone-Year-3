import axios from 'axios';

// Shared axios instance — all requests go to the backend base URL
const api = axios.create({
  baseURL: `${import.meta.env.VITE_BASE_URL || 'http://localhost:3000'}/api`,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token automatically to every request if it exists
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export default api;
