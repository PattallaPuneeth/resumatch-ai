'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { QueryClientContext } from '@tanstack/react-query';
import { apiClient, UserSummary, ApiProblemError, getCsrfTokenFromCookie } from './apiClient';

interface AuthContextValue {
  user: UserSummary | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (credentials: { username: string; password: string }) => Promise<UserSummary>;
  register: (data: { username: string; password: string }) => Promise<{ recoveryCodes?: string[] }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setSharePersonalInfoWithAi: (share: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Data loaded for one account must not show up for the next one on the same computer
  const queryClient = useContext(QueryClientContext);

  const refreshUser = useCallback(async () => {
    // Every session (register, login, refresh) sets the readable csrf_token cookie, and logout
    // clears it. Without it there is no session to restore, so skip /auth/me and the refresh
    // attempt that would follow: two failing requests on every page for logged-out visitors.
    if (!getCsrfTokenFromCookie()) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    try {
      const response = await apiClient.auth.getMe();
      setUser(response.user);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (credentials: { username: string; password: string }) => {
    const res = await apiClient.auth.login(credentials);
    queryClient?.clear();
    setUser(res.user);
    return res.user;
  };

  const register = async (data: { username: string; password: string }) => {
    const res = await apiClient.auth.register(data);
    queryClient?.clear();
    setUser(res.user);
    return { recoveryCodes: res.recoveryCodes };
  };

  const logout = async () => {
    try {
      await apiClient.auth.logout();
    } catch {
      // Clear client state even if network call errors
    } finally {
      setUser(null);
      queryClient?.clear();
    }
  };

  const setSharePersonalInfoWithAi = async (share: boolean) => {
    const saved = await apiClient.auth.setAiPrivacy(share);
    setUser((u) => (u ? { ...u, sharePersonalInfoWithAi: saved.sharePersonalInfoWithAi } : u));
  };

  const value: AuthContextValue = {
    user,
    isLoading,
    isAuthenticated: !!user,
    login,
    register,
    logout,
    refreshUser,
    setSharePersonalInfoWithAi,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
