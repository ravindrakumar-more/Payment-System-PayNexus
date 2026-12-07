'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthLayout } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, DUMMY_MODE } from '@/lib/api';
import { useSession } from '@/hooks/use-session';
import { AlertCircle, Loader2, MailCheck, MailOpen } from 'lucide-react';

export default function VerifyEmailPage() {
  const router = useRouter();
  const { user, refreshUser } = useSession();
  const [token, setToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  // In dummy mode the "email" is simulated: prefill with the generated token.
  useEffect(() => {
    if (DUMMY_MODE && user?.verificationToken) setToken(user.verificationToken);
  }, [user]);

  async function verify(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    if (!token.trim()) return setError('Paste the verification link or token from your email.');
    setBusy(true);
    try {
      const { user: verified } = await api.verifyEmail(token.trim());
      refreshUser({ ...verified, emailVerified: true });
      setDone(true);
      setTimeout(() => router.push('/dashboard'), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <AuthLayout title="Email verified" subtitle="Your account is now fully active.">
        <div className="rounded-xl border border-success/30 bg-success/10 p-6 text-center">
          <MailCheck className="mx-auto h-12 w-12 text-success" />
          <p className="mt-3 font-semibold text-foreground">You&apos;re all set!</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Redirecting you to your dashboard…
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Verify your email"
      subtitle={
        user
          ? `We sent a verification link to ${user.email}. In dummy mode, the token is prefilled below.`
          : 'Paste the verification link or token from your email.'
      }
    >
      <form onSubmit={verify} className="space-y-4">
        <div className="space-y-1.5">
          <span className="text-sm font-medium">Verification token or link</span>
          <Input
            placeholder="Verification token (e.g. verify_abc123)"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
        </div>
        {error && (
          <p className="flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </p>
        )}
        <Button type="submit" disabled={busy} className="w-full gap-2">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailOpen className="h-4 w-4" />}
          {busy ? 'Verifying…' : 'Verify email'}
        </Button>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        <Link href="/dashboard" className="font-semibold text-primary hover:underline">
          Skip for now
        </Link>
      </p>
    </AuthLayout>
  );
}
