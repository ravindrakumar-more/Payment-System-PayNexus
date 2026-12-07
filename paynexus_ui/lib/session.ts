import type { AuthSession, User } from './types';

/**
 * Browser-side session storage shared by lib/api (to send the JWT) and the
 * useSession hook (to render the signed-in user).
 */
const SESSION_KEY = 'paynexus_session_v2';
const SESSION_EVENT = 'paynexus:session';

export interface StoredSession {
  user: User;
  accessToken: string;
  expiresAt?: string;
}

const isBrowser = () => typeof window !== 'undefined';

export function getStoredSession(): StoredSession | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (!parsed.user || !parsed.accessToken) return null;
    if (parsed.expiresAt && Date.parse(parsed.expiresAt) <= Date.now()) {
      window.localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return { user: parsed.user, accessToken: parsed.accessToken, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

export function getAccessToken(): string | null {
  return getStoredSession()?.accessToken ?? null;
}

function notify() {
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function saveSession(session: AuthSession): void {
  if (!isBrowser()) return;
  const stored: StoredSession = {
    user: session.user,
    accessToken: session.accessToken,
    expiresAt: session.expiresAt,
  };
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(stored));
  notify();
}

export function updateStoredUser(user: User): void {
  const current = getStoredSession();
  if (!current) return;
  window.localStorage.setItem(SESSION_KEY, JSON.stringify({ ...current, user }));
  notify();
}

export function clearSession(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(SESSION_KEY);
  notify();
}

/** Subscribe to session changes (this tab and other tabs). Returns an unsubscribe fn. */
export function subscribeSession(listener: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === SESSION_KEY) listener();
  };
  window.addEventListener(SESSION_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(SESSION_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * Only allow same-origin relative paths for ?next= redirects (prevents open
 * redirects such as ?next=https://evil.example or ?next=//evil.example).
 */
export function safeNextPath(next: string | null | undefined, fallback: string): string {
  if (!next) return fallback;
  if (!next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  return next;
}

/** Called on a 401: drop the session and send the user to sign in. */
export function handleUnauthorized(): void {
  clearSession();
  if (!isBrowser()) return;
  const { pathname, search } = window.location;
  if (pathname.startsWith('/login') || pathname === '/admin') return;
  window.location.assign(`/login?next=${encodeURIComponent(pathname + search)}`);
}
