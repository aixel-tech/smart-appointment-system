import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  setAccessToken,
  setOnSessionExpired,
  refreshAccessToken,
} from '../../api/client.js';
import * as authApi from '../../api/auth.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // True while the one-shot silent refresh runs on app load — guards keep
  // rendering a loader until we know whether a session exists.
  const [initializing, setInitializing] = useState(true);

  const applySession = useCallback((data) => {
    setAccessToken(data.accessToken);
    setUser(data.user);
  }, []);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  // Silent refresh on load: the memory-only access token is gone after a reload,
  // but the httpOnly refresh cookie survives — exchange it to restore the session
  // (SEC §2.2/2.3). Failure just means "not logged in".
  useEffect(() => {
    let active = true;
    refreshAccessToken()
      .then((data) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        /* no valid session — stay logged out */
      })
      .finally(() => {
        if (active) setInitializing(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Let the axios interceptor tear down the session on a hard auth failure and
  // tell the user why (FE §7).
  useEffect(() => {
    setOnSessionExpired(() => {
      clearSession();
      toast.error('Session expired, please log in again.');
    });
    return () => setOnSessionExpired(null);
  }, [clearSession]);

  const login = useCallback(
    async (credentials) => {
      const data = await authApi.login(credentials);
      applySession(data);
      return data;
    },
    [applySession]
  );

  const register = useCallback(
    async (payload) => {
      const data = await authApi.register(payload);
      applySession(data);
      return data;
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      /* even if the network call fails, drop the local session */
    }
    clearSession();
  }, [clearSession]);

  // Merge server-updated fields (e.g. after PATCH /me) into the session user.
  const updateUser = useCallback((patch) => setUser((prev) => ({ ...prev, ...patch })), []);

  const value = { user, initializing, login, register, logout, updateUser };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
