'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthLayout } from '@/components/auth/auth-shell';
import { ErrorNote, FullPageSpinner, fmtDateTime } from '@/components/payments/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useSession } from '@/hooks/use-session';
import type { AdminInvitePreview } from '@/lib/types';
import { Loader2, ShieldCheck } from 'lucide-react';

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <AcceptInviteContent />
    </Suspense>
  );
}

function AcceptInviteContent() {
  const params = useSearchParams();
  const token = params.get('token') ?? '';
  const router = useRouter();
  const { signIn } = useSession();
  const [invite, setInvite] = useState<AdminInvitePreview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ fullName: '', phone: '', password: '', confirm: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) {
      setLoadError('This invite link is missing its token.');
      setLoading(false);
      return;
    }
    api
      .getAdminInvite(token)
      .then(setInvite)
      .catch((err: unknown) => setLoadError(errorMessage(err, 'This invite is invalid, already used or expired.')))
      .finally(() => setLoading(false));
  }, [token]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const name = form.fullName.trim();
    if (name.length < 3 || name.length > 80) return setError('Full name must be between 3 and 80 characters.');
    if (!/^\+?[0-9 \-]{8,20}$/.test(form.phone.trim())) return setError('Please enter a valid phone number.');
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      return setError('Password must be at least 8 characters and contain a letter and a digit.');
    }
    if (form.password !== form.confirm) return setError('Passwords do not match.');
    setBusy(true);
    try {
      const session = await api.acceptAdminInvite(token, { fullName: name, phone: form.phone.trim(), password: form.password });
      signIn(session);
      router.push('/admin');
    } catch (err) {
      setError(errorMessage(err, 'Could not accept the invite.'));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <FullPageSpinner />;

  if (loadError || !invite) {
    return (
      <AuthLayout title="Invite unavailable" subtitle="This admin invite can't be used.">
        <ErrorNote message={loadError ?? 'This invite is invalid, already used or expired.'} />
        <p className="text-sm text-muted-foreground">Ask an existing admin to send you a new invite.</p>
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Go to sign in</Link>
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Join PayNexus as an admin"
      subtitle={`${invite.invitedBy} invited ${invite.email}. The invite expires ${fmtDateTime(invite.expiresAt)}.`}
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" value={invite.email} disabled />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="fullName">Full name</Label>
            <Input id="fullName" value={form.fullName} onChange={set('fullName')} placeholder="Your name" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" value={form.phone} onChange={set('phone')} placeholder="+91 90000 00000" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" value={form.password} onChange={set('password')} placeholder="8+ chars, letter & digit" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm">Confirm password</Label>
            <Input id="confirm" type="password" value={form.confirm} onChange={set('confirm')} placeholder="Repeat password" />
          </div>
        </div>
        <ErrorNote message={error} />
        <Button type="submit" disabled={busy} className="w-full gap-2">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
          {busy ? 'Creating admin account…' : 'Accept invite & sign in'}
        </Button>
      </form>
    </AuthLayout>
  );
}
