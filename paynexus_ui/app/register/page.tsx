'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthLayout, DummyModeBanner } from '@/components/auth/auth-shell';
import { ErrorNote, FullPageSpinner } from '@/components/payments/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { safeNextPath } from '@/lib/session';
import { useSession } from '@/hooks/use-session';
import { Loader2, MailCheck, UserPlus } from 'lucide-react';

export default function RegisterPage() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <RegisterContent />
    </Suspense>
  );
}

function RegisterContent() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get('next'), '');
  const { signIn } = useSession();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirm: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const name = form.fullName.trim();
    if (name.length < 3 || name.length > 80) return setError('Full name must be between 3 and 80 characters.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError('Please enter a valid email address.');
    if (!/^\+?[0-9 \-]{8,20}$/.test(form.phone.trim())) return setError('Please enter a valid phone number.');
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      return setError('Password must be at least 8 characters and contain a letter and a digit.');
    }
    if (form.password !== form.confirm) return setError('Passwords do not match.');

    setBusy(true);
    try {
      const session = await api.register({
        fullName: name,
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
      });
      signIn(session);
      router.push(next ? `/verify-email?next=${encodeURIComponent(next)}` : '/verify-email');
    } catch (err) {
      setError(errorMessage(err, 'Registration failed.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Create your account" subtitle="Register once — then request cards or UPI and pay any merchant.">
      <DummyModeBanner />
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="fullName">Full name</Label>
          <Input id="fullName" placeholder="Aarav Sharma" value={form.fullName} onChange={set('fullName')} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" placeholder="you@example.com" value={form.email} onChange={set('email')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" placeholder="+91 98200 11223" value={form.phone} onChange={set('phone')} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" placeholder="8+ chars, letter & digit" value={form.password} onChange={set('password')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm">Confirm password</Label>
            <Input id="confirm" type="password" placeholder="Repeat password" value={form.confirm} onChange={set('confirm')} />
          </div>
        </div>

        <ErrorNote message={error} />

        <Button type="submit" disabled={busy} className="w-full gap-2">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          {busy ? 'Creating account…' : 'Create account'}
        </Button>
      </form>

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <MailCheck className="h-3.5 w-3.5 text-accent" />
        We&apos;ll send a verification link to your email — card requests unlock after verification.
      </p>
      <p className="text-center text-sm text-muted-foreground">
        Already registered?{' '}
        <Link
          href={next ? `/login?next=${encodeURIComponent(next)}` : '/login'}
          className="font-semibold text-primary hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
