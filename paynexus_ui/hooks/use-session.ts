'use client';

import { useCallback, useEffect, useState } from 'react';
import type { User } from '@/lib/types';

const SESSION_KEY = 'paynexus_session';

export function useSession() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SESSION_KEY);
      setUser(raw ? (JSON.parse(raw) as User) : null);
    } catch {
      setUser(null);
    }
    setLoading(false);
  }, []);

  const signIn = useCallback((u: User) => {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(u));
    setUser(u);
  }, []);

  const signOut = useCallback(() => {
    window.localStorage.removeItem(SESSION_KEY);
    setUser(null);
  }, []);

  const refreshUser = useCallback((u: User) => {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(u));
    setUser(u);
  }, []);

  return { user, loading, signIn, signOut, refreshUser };
}
