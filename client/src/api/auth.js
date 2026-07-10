import { api } from './client.js';

// Typed API wrappers — components never call axios directly (FE §1).
export const login = (credentials) =>
  api.post('/auth/login', credentials).then((r) => r.data);

export const register = (payload) =>
  api.post('/auth/register', payload).then((r) => r.data);

export const logout = () => api.post('/auth/logout').then((r) => r.data);

export const getMe = () => api.get('/me').then((r) => r.data);

export const updateMe = (patch) => api.patch('/me', patch).then((r) => r.data);
