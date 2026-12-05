import api from '../api';

/**
 * Fetch the currently authenticated user's profile from the session cookie.
 */
export async function getCurrentUser() {
  const { data } = await api.get('/auth/me');
  return data;
}

/**
 * Authenticate a user with email and password.
 */
export async function login({ email, password }) {
  const { data } = await api.post('/auth/login', { email, password });
  return data;
}

/**
 * Clear the backend session cookie.
 */
export async function logout() {
  const { data } = await api.post('/auth/logout');
  return data;
}
