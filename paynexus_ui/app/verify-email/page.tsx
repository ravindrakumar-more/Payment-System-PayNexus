'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthLayout } from '@/components/auth/auth-shell';
import { ErrorNote, FullPageSpinner } from '@/components/payments/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, DUMMY_MODE } from '@/lib/api';
import { dummyVerificationToken } from '@/lib/dummyApi';
import { errorMessage } from '@/lib/errors';
import { getStoredSession, safeNextPath } from '@/lib/session';
import { useSession } from '@/hooks/use-session';
import { Loader2, MailCheck, MailOpen, Send } from 'lucide-react';

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <VerifyEmailContent />
    </Suspense>
  );
}

/** Accepts a raw token or a pasted link containing ?token=... */
function extractToken(input: string): string {
  const trimmed = input.trim();
  const m = trimmed.match(/[?&]token=([^&#\s]+)/);
  return m ? decodeURIComponent(m[1]) : trimmed;
}

function VerifyEmailContent() {
  const router = useRouter();
  const params = useSearchParams();
  const urlToken = params.get('token');
  const next = safeNextPath(params.get('next'), '');
  const { user, loading, setUser } = useSession();
  const [token, setToken] = useState(urlToken ?? '');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const autoTried = useRef(false);

  // Dummy mode: the "email" is simulated, so prefill the generated token.
  useEffect(() => {
    if (DUMMY_MODE && !urlToken && user && !user.emailVerified) {
      const t = dummyVerificationToken(user.email);
      if (t) setToken(t);
    }
  }, [user, urlToken]);

  async function verify(raw: string) {
    setError(null);
    setInfo(null);
    const t = extractToken(raw);
    if (!t) return setError('Paste the verification link or token from your email.');
    setBusy(true);
    try {
      const { user: verified } = await api.verifyEmail(t);
      const current = getStoredSession()?.user;
      if (current && current.id === verified.id) setUser({ ...verified, emailVerified: true });
      setDone(true);
      const signedIn = Boolean(current);
      setTimeout(() => router.push(next || (signedIn ? '/dashboard' : '/login')), 1500);
    } catch (err) {
      setError(errorMessage(err, 'Verification failed.'));
    } finally {
      setBusy(false);
    }
  }

  // Opened from the email link: verify automatically, once.
  useEffect(() => {
    if (urlToken && !loading && !autoTried.current) {
      autoTried.current = true;
      void verify(urlToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlToken, loading]);

  async function resend() {
    if (!user) return;
    setError(null);
    try {
      await api.resendVerification(user.email);
      setInfo(`A new verification link was sent to ${user.email}.`);
      if (DUMMY_MODE) {
        const t = dummyVerificationToken(user.email);
        if (t) setToken(t);
      }
    } catch (err) {
      setError(errorMessage(err, 'Could not resend the email.'));
    }
  }

  if (done) {
    return (
      <AuthLayout title="Email verified" subtitle="Your account is now fully active.">
        <div className="rounded-xl border border-success/30 bg-success/10 p-6 text-center">
          <MailCheck className="mx-auto h-12 w-12 text-success" />
          <p className="mt-3 font-semibold text-foreground">You&apos;re all set!</p>
          <p className="mt-1 text-sm text-muted-foreground">Redirecting you…</p>
        </div>
      </AuthLayout>
    );
  }

  if (user?.emailVerified && !urlToken) {
    return (
      <AuthLayout title="Email already verified" subtitle={`${user.email} is verified.`}>
        <Button asChild className="w-full">
          <Link href={next || '/dashboard'}>Continue</Link>
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Verify your email"
      subtitle={
        user
          ? `We sent a verification link to ${user.email}.${DUMMY_MODE ? ' In dummy mode, the token is prefilled below.' : ' Click it, or paste it below.'}`
          : 'Paste the verification link or token from your email.'
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void verify(token);
        }}
        className="space-y-4"
      >
        <div className="space-y-1.5">
          <span className="text-sm font-medium">Verification token or link</span>
          <Input
            placeholder="Paste the link from the email, or the token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
        </div>
        <ErrorNote message={error} />
        {info && <p className="rounded-lg bg-success/10 px-3 py-2 text-sm text-success">{info}</p>}
        <Button type="submit" disabled={busy} className="w-full gap-2">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailOpen className="h-4 w-4" />}
          {busy ? 'Verifying…' : 'Verify email'}
        </Button>
      </form>
      <div className="flex items-center justify-between text-sm">
        {user ? (
          <button type="button" onClick={resend} className="flex items-center gap-1.5 font-medium text-primary hover:underline">
            <Send className="h-3.5 w-3.5" /> Resend email
          </button>
        ) : (
          <span />
        )}
        <Link href={next || (user ? '/dashboard' : '/login')} className="font-semibold text-primary hover:underline">
          Skip for now
        </Link>
      </div>
    </AuthLayout>
  );
}
