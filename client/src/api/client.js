import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL;

// --- In-memory access token (SEC §2.2/2.3) -------------------------------
// The access token lives ONLY in this module's memory — never localStorage or
// sessionStorage — so an XSS payload can't read a long-lived credential. It is
// lost on reload and restored by a silent /auth/refresh (see AuthContext).
let accessToken = null;
export function setAccessToken(token) {
  accessToken = token;
}
export function getAccessToken() {
  return accessToken;
}

// AuthContext registers this so the interceptor can force a logout on a hard
// auth failure without importing React.
let onSessionExpired = null;
export function setOnSessionExpired(fn) {
  onSessionExpired = fn;
}

export const api = axios.create({ baseURL, withCredentials: true });

// Attach the bearer token to every request.
api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// Bare client for the refresh call so it never recurses through the response
// interceptor below.
const refreshClient = axios.create({ baseURL, withCredentials: true });

// De-dupe concurrent refreshes: many requests can 401 at once, but only one
// /auth/refresh should fire; the rest await the same promise.
let refreshing = null;
export function refreshAccessToken() {
  if (!refreshing) {
    refreshing = refreshClient
      .post('/auth/refresh')
      .then((res) => {
        setAccessToken(res.data.accessToken);
        return res.data; // { accessToken, user }
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

// On a 401, try exactly one silent refresh + retry; a second failure clears the
// session (SEC §2.2, FE §7). Auth endpoints are exempt — a 401 there means bad
// credentials / no session, not an expired access token, so we must not loop.
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;
    const isAuthRoute = original?.url?.includes('/auth/');

    if (status === 401 && original && !original._retry && !isAuthRoute) {
      original._retry = true;
      try {
        const { accessToken: fresh } = await refreshAccessToken();
        original.headers.Authorization = `Bearer ${fresh}`;
        return api(original);
      } catch (refreshErr) {
        setAccessToken(null);
        if (onSessionExpired) onSessionExpired();
        return Promise.reject(refreshErr);
      }
    }
    return Promise.reject(error);
  }
);

export default api;
