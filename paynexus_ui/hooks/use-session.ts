'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import {
  clearSession,
  getStoredSession,
  saveSession,
  subscribeSession,
  updateStoredUser,
  type StoredSession,
} from '@/lib/session';
import type { AuthSession, User } from '@/lib/types';

/**
 * Signed-in user + JWT, persisted in localStorage (lib/session.ts) and kept in
 * sync across components and tabs.
 */
export function useSession() {
  const [session, setSession] = useState<StoredSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const sync = () => setSession(getStoredSession());
    sync();
    setLoading(false);
    return subscribeSession(sync);
  }, []);

  const signIn = useCallback((s: AuthSession) => {
    saveSession(s);
  }, []);

  const signOut = useCallback(() => {
    clearSession();
  }, []);

  /** Replace the cached user (e.g. after email verification). */
  const setUser = useCallback((u: User) => {
    updateStoredUser(u);
  }, []);

  /** Re-fetch the current user from the server (GET /auth/me in live mode). */
  const refreshUser = useCallback(async (): Promise<User | null> => {
    if (!getStoredSession()) return null;
    try {
      const u = await api.me();
      updateStoredUser(u);
      return u;
    } catch {
      return null;
    }
  }, []);

  return {
    user: session?.user ?? null,
    accessToken: session?.accessToken ?? null,
    loading,
    signIn,
    signOut,
    setUser,
    refreshUser,
  };
}
