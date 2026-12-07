'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminsPanel, FundRequestsPanel, MerchantsPanel, PaymentRequestsPanel, TransactionsPanel, UsersPanel } from '@/components/admin/panels';
import { DecisionDialog, type PendingDecision } from '@/components/admin/decision-dialog';
import { BrandMark, DummyModeBanner } from '@/components/auth/auth-shell';
import { LoginForm } from '@/components/auth/login-form';
import { ModeBadge, PageShell } from '@/components/layout/app-shell';
import { ErrorNote, FullPageSpinner, StatCard } from '@/components/payments/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useSession } from '@/hooks/use-session';
import type { FundRequest, Merchant, PaymentMethodRequest, User } from '@/lib/types';
import { CreditCard, HandCoins, Loader2, ShieldCheck, Store } from 'lucide-react';

export default function AdminPage() {
  const { user, loading, signOut } = useSession();

  if (loading) return <FullPageSpinner />;
  if (!user || user.role !== 'ADMIN') return <AdminSignIn signedInAs={user} onSignOut={signOut} />;
  return <AdminConsole user={user} />;
}

/** Inline admin sign-in shown on /admin instead of redirecting to /login. */
function AdminSignIn({ signedInAs, onSignOut }: { signedInAs: User | null; onSignOut: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <BrandMark />
          <ModeBadge />
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" /> Admin console
            </CardTitle>
            <CardDescription>Sign in with an administrator account.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {signedInAs && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <span>
                  You&apos;re signed in as <b>{signedInAs.email}</b>, which is not an admin account.
                </span>
                <div className="flex gap-2">
                  <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                    <Link href="/dashboard">Dashboard</Link>
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={onSignOut}>
                    Sign out
                  </Button>
                </div>
              </div>
            )}
            <DummyModeBanner />
            {/* On success the session hook re-renders this page as the console. */}
            <LoginForm requireAdmin demoButtons="admin" onSuccess={() => undefined} />
          </CardContent>
        </Card>
        <p className="text-center text-sm text-muted-foreground">
          Not an admin?{' '}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Go to the user sign-in
          </Link>
        </p>
      </div>
    </div>
  );
}

function AdminConsole({ user }: { user: User }) {
  const [requests, setRequests] = useState<PaymentMethodRequest[]>([]);
  const [funds, setFunds] = useState<FundRequest[]>([]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingDecision | null>(null);

  const loadRequests = useCallback(async () => setRequests(await api.getAllRequests()), []);
  const loadFunds = useCallback(async () => setFunds(await api.getAllFundRequests()), []);
  const loadMerchants = useCallback(async () => setMerchants(await api.getAllMerchants()), []);

  useEffect(() => {
    (async () => {
      try {
        await Promise.all([loadRequests(), loadFunds(), loadMerchants()]);
      } catch (err) {
        setError(errorMessage(err, 'Could not load the admin console.'));
      } finally {
        setLoading(false);
      }
    })();
  }, [loadRequests, loadFunds, loadMerchants]);

  const pendingRequests = requests.filter((r) => r.status === 'PENDING').length;
  const pendingFunds = funds.filter((f) => f.status === 'PENDING').length;
  const pendingMerchants = merchants.filter((m) => m.status === 'PENDING').length;
  const activeMerchants = merchants.filter((m) => m.status === 'ACTIVE').length;

  return (
    <PageShell user={user}>
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Admin console</h1>
            <p className="text-sm text-muted-foreground">
              Approve payment methods, fund requests and merchants; manage users and admins.
            </p>
          </div>
        </div>

        <ErrorNote message={error} />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard icon={<CreditCard className="h-5 w-5" />} label="Pending payment-method requests" value={String(pendingRequests)} accent={pendingRequests > 0} />
          <StatCard icon={<HandCoins className="h-5 w-5" />} label="Pending fund requests" value={String(pendingFunds)} accent={pendingFunds > 0} />
          <StatCard icon={<Store className="h-5 w-5" />} label="Pending merchant applications" value={String(pendingMerchants)} accent={pendingMerchants > 0} />
          <StatCard icon={<Store className="h-5 w-5" />} label="Active merchants" value={String(activeMerchants)} />
        </div>

        {loading ? (
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        ) : (
          <Tabs defaultValue="requests" className="space-y-4">
            <TabsList className="flex h-auto flex-wrap justify-start">
              <TabsTrigger value="requests">Payment requests ({pendingRequests})</TabsTrigger>
              <TabsTrigger value="funds">Fund requests ({pendingFunds})</TabsTrigger>
              <TabsTrigger value="merchants">Merchants ({pendingMerchants})</TabsTrigger>
              <TabsTrigger value="transactions">Transactions</TabsTrigger>
              <TabsTrigger value="users">Users</TabsTrigger>
              <TabsTrigger value="admins">Admins</TabsTrigger>
            </TabsList>
            <TabsContent value="requests">
              <PaymentRequestsPanel requests={requests} ask={setPending} onChanged={loadRequests} />
            </TabsContent>
            <TabsContent value="funds">
              <FundRequestsPanel funds={funds} ask={setPending} onChanged={loadFunds} />
            </TabsContent>
            <TabsContent value="merchants">
              <MerchantsPanel merchants={merchants} ask={setPending} onChanged={loadMerchants} />
            </TabsContent>
            <TabsContent value="transactions">
              <TransactionsPanel />
            </TabsContent>
            <TabsContent value="users">
              <UsersPanel />
            </TabsContent>
            <TabsContent value="admins">
              <AdminsPanel me={user} />
            </TabsContent>
          </Tabs>
        )}
      </div>
      <DecisionDialog pending={pending} onClose={() => setPending(null)} />
    </PageShell>
  );
}
