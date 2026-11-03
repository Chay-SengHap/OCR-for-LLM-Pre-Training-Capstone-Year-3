import axios from 'axios';

// Shared axios instance — all requests go to the backend base URL
const api = axios.create({
  baseURL: `${import.meta.env.VITE_BASE_URL}/api`,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
  timeout: 30000
});


export default api;
