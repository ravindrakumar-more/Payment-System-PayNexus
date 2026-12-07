'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ErrorNote } from '@/components/payments/shared';
import { api } from '@/lib/api';
import { DEMO_ADMIN_EMAIL, DEMO_PASSWORD, DEMO_USER_EMAIL } from '@/lib/config';
import { errorMessage } from '@/lib/errors';
import { useSession } from '@/hooks/use-session';
import type { AuthSession } from '@/lib/types';
import { Loader2, LogIn } from 'lucide-react';

/**
 * Email + password sign-in. Used by /login and by the inline admin sign-in on /admin.
 * The demo-credential buttons are shown in both modes: the accounts are seeded
 * in dummy mode and by the backend's dev seed.
 */
export function LoginForm({
  onSuccess,
  requireAdmin = false,
  demoButtons = 'both',
}: {
  onSuccess: (session: AuthSession) => void;
  requireAdmin?: boolean;
  demoButtons?: 'both' | 'admin' | 'none';
}) {
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError('Please enter a valid email address.');
    if (!password) return setError('Please enter your password.');
    setBusy(true);
    try {
      const session = await api.login(email.trim(), password);
      if (requireAdmin && session.user.role !== 'ADMIN') {
        setError('This account is not an admin. Use an admin account to open the console.');
        return;
      }
      signIn(session);
      onSuccess(session);
    } catch (err) {
      setError(errorMessage(err, 'Sign in failed.'));
    } finally {
      setBusy(false);
    }
  }

  const fill = (e: string) => {
    setEmail(e);
    setPassword(DEMO_PASSWORD);
    setError(null);
  };

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </div>

        <ErrorNote message={error} />

        <Button type="submit" disabled={busy} className="w-full gap-2">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>

      {demoButtons !== 'none' && DEMO_PASSWORD && (
        <div className={`grid gap-2 ${demoButtons === 'both' ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {demoButtons === 'both' && (
            <Button type="button" variant="outline" size="sm" onClick={() => fill(DEMO_USER_EMAIL)}>
              Fill user demo
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={() => fill(DEMO_ADMIN_EMAIL)}>
            Fill admin demo
          </Button>
        </div>
      )}
    </div>
  );
}
