import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiRequest,
  getStoredDevUser,
  getStoredToken,
  setStoredDevUser,
  setStoredToken,
  type DevAuthUser,
} from '../services/api';
import type { UserProfile } from '../types';

export interface AuthConfig {
  google_client_id: string;
  auth_configured: boolean;
  dev_login_enabled: boolean;
  app_name: string;
}

interface AuthContextValue {
  user: UserProfile | null;
  authConfig: AuthConfig;
  loading: boolean;
  error: string | null;
  loginWithGoogle: (credential: string) => Promise<void>;
  signInDev: (devUser: DevAuthUser) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authConfig, setAuthConfig] = useState<AuthConfig>({
    google_client_id: (import.meta.env.VITE_GOOGLE_CLIENT_ID as string) || '',
    auth_configured: Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID),
    dev_login_enabled: false,
    app_name: 'Tamil Nadu 12th History Exam & Learning Platform',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshProfile = useCallback(async () => {
    try {
      const profile = await apiRequest<UserProfile>('/api/profile');
      setUser(profile);
      setError(null);
    } catch {
      setStoredToken(null);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        const cfg = await apiRequest<AuthConfig>('/api/auth/config');
        if (active && cfg && typeof cfg === 'object' && 'google_client_id' in cfg) {
          setAuthConfig(cfg);
        }
      } catch {
        // Keep fallback env config
      }

      const token = getStoredToken();
      const devUser = getStoredDevUser();
      if (!token && !devUser) {
        if (active) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      await refreshProfile();
      if (active) {
        setLoading(false);
      }
    }

    init();

    const onExpired = () => {
      setUser(null);
    };
    window.addEventListener('auth:expired', onExpired);
    return () => {
      active = false;
      window.removeEventListener('auth:expired', onExpired);
    };
  }, [refreshProfile]);

  const loginWithGoogle = useCallback(async (credential: string) => {
    setError(null);
    try {
      const res = await apiRequest<{ access_token: string; user: UserProfile }>('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({ credential }),
      });
      setStoredToken(res.access_token);
      setUser(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed');
      throw err;
    }
  }, []);

  const signInDev = useCallback(async (devUser: DevAuthUser) => {
    setError(null);
    setStoredDevUser(devUser);
    try {
      const res = await apiRequest<{ access_token: string; user: UserProfile }>('/api/auth/dev-login', {
        method: 'POST',
        body: JSON.stringify({ name: devUser.name, email: devUser.email }),
      });
      setStoredToken(res.access_token);
      setUser(res.user);
    } catch {
      await refreshProfile();
    }
  }, [refreshProfile]);

  const signOut = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network errors on logout
    }
    setStoredToken(null);
    setStoredDevUser(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authConfig,
        loading,
        error,
        loginWithGoogle,
        signInDev,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
