'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PageShell } from '@/components/layout/app-shell';
import { DeveloperTab } from '@/components/dashboard/developer-tab';
import { NewRequestDialog } from '@/components/dashboard/new-request-dialog';
import { WalletTab } from '@/components/dashboard/wallet-tab';
import {
  EmptyState,
  ErrorNote,
  FullPageSpinner,
  StatCard,
  StatusBadge,
  TypeIcon,
  fmtDate,
  fmtDateTime,
  fmtMoney,
  methodTypeLabel,
  requestMethodLabel,
} from '@/components/payments/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useSession } from '@/hooks/use-session';
import type { PaymentInstrument, PaymentMethodRequest, Transaction, Wallet as WalletModel } from '@/lib/types';
import { ArrowUpRight, CheckCircle2, Clock, CreditCard, IndianRupee, MailWarning } from 'lucide-react';

export default function DashboardPage() {
  const { user, loading, refreshUser } = useSession();
  const router = useRouter();
  const [requests, setRequests] = useState<PaymentMethodRequest[]>([]);
  const [instruments, setInstruments] = useState<PaymentInstrument[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [wallet, setWallet] = useState<WalletModel | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const userId = user?.id;

  useEffect(() => {
    if (!loading && !user) router.replace('/login?next=%2Fdashboard');
  }, [loading, user, router]);

  // Keep the cached user fresh (e.g. email verified in another tab / by link).
  useEffect(() => {
    if (userId) void refreshUser();
  }, [userId, refreshUser]);

  const loadWallet = useCallback(async () => {
    try {
      setWallet(await api.getWallet());
    } catch (err) {
      setError(errorMessage(err, 'Could not load wallet.'));
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    (async () => {
      try {
        const [r, i, t] = await Promise.all([api.getMyRequests(), api.getMyInstruments(), api.getMyTransactions()]);
        setRequests(r);
        setInstruments(i);
        setTransactions(t);
        await loadWallet();
      } catch (err) {
        setError(errorMessage(err, 'Could not load your dashboard.'));
      } finally {
        setDataLoading(false);
      }
    })();
  }, [userId, loadWallet]);

  if (loading || !user) return <FullPageSpinner />;

  const totalPaid = transactions.filter((t) => t.status === 'SUCCESS').reduce((s, t) => s + t.amount, 0);
  const sortedRequests = [...requests].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));

  return (
    <PageShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Hello, {user.fullName.split(' ')[0]}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your payment methods, wallet, transactions and API access.
            </p>
          </div>
          <Button asChild className="gap-2 bg-accent hover:bg-accent/90">
            <Link href="/checkout">
              <ArrowUpRight className="h-4 w-4" /> Try merchant checkout
            </Link>
          </Button>
        </div>

        {!user.emailVerified && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3">
            <p className="flex items-center gap-2 text-sm text-amber-900">
              <MailWarning className="h-4 w-4" /> Verify your email to request a credit or debit card and to apply for
              API access.
            </p>
            <Button asChild size="sm" variant="outline" className="border-amber-400 text-amber-900 hover:bg-amber-100">
              <Link href="/verify-email">Verify now</Link>
            </Button>
          </div>
        )}

        <ErrorNote message={error} />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard icon={<IndianRupee className="h-5 w-5" />} label="Wallet balance" value={fmtMoney(wallet?.balance ?? 0)} accent />
          <StatCard icon={<CreditCard className="h-5 w-5" />} label="Active payment methods" value={String(instruments.length)} />
          <StatCard
            icon={<Clock className="h-5 w-5" />}
            label="Pending requests"
            value={String(requests.filter((r) => r.status === 'PENDING').length)}
          />
          <StatCard icon={<CheckCircle2 className="h-5 w-5" />} label="Total paid (successful)" value={fmtMoney(totalPaid)} />
        </div>

        <Tabs defaultValue="methods" className="space-y-4">
          <TabsList className="flex h-auto flex-wrap justify-start">
            <TabsTrigger value="methods">Payment methods</TabsTrigger>
            <TabsTrigger value="requests">My requests</TabsTrigger>
            <TabsTrigger value="wallet">Wallet</TabsTrigger>
            <TabsTrigger value="transactions">Transactions</TabsTrigger>
            <TabsTrigger value="developer">Developer / API</TabsTrigger>
          </TabsList>

          <TabsContent value="methods" className="space-y-4">
            <NewRequestDialog
              userVerified={user.emailVerified}
              existing={requests}
              onCreated={(r) => setRequests((prev) => [r, ...prev])}
            />
            {instruments.length === 0 && !dataLoading && (
              <EmptyState
                title="No approved payment methods yet"
                body="Request a credit card, debit card or UPI handle. Once an admin approves it, it becomes payable — and your first approval credits ₹50,000 to your wallet."
              />
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {instruments.map((inst) => (
                <Card key={inst.id} className="relative overflow-hidden">
                  <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-primary to-accent" />
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-base font-semibold">{methodTypeLabel(inst.type)}</CardTitle>
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <TypeIcon type={inst.type} />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-1">
                    <p className="font-mono text-sm font-semibold tracking-wide text-foreground">{inst.displayLabel}</p>
                    <p className="text-xs text-muted-foreground">{inst.bankName}</p>
                    <p className="pt-2 text-xs text-muted-foreground">
                      Daily limit <span className="font-semibold text-foreground">{fmtMoney(inst.dailyLimit)}</span>
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="requests" className="space-y-4">
            {requests.length === 0 && !dataLoading && (
              <EmptyState title="No requests yet" body="Your card and UPI requests will appear here with their approval status." />
            )}
            {sortedRequests.map((r) => (
              <Card key={r.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <TypeIcon type={r.type} />
                    </div>
                    <div>
                      <p className="font-semibold">{methodTypeLabel(r.type)}</p>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-mono">{requestMethodLabel(r)}</span> · Requested {fmtDate(r.requestedAt)}
                      </p>
                      {r.adminNote && r.status === 'REJECTED' && (
                        <p className="mt-1 text-xs font-medium text-destructive">Reason: {r.adminNote}</p>
                      )}
                    </div>
                  </div>
                  <StatusBadge status={r.status} label={r.status === 'PENDING' ? 'Pending approval' : undefined} />
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="wallet">
            <WalletTab wallet={wallet} onWalletChanged={loadWallet} />
          </TabsContent>

          <TabsContent value="transactions" className="space-y-3">
            {transactions.length === 0 && !dataLoading && (
              <EmptyState title="No transactions yet" body="Payments you make through the checkout will show up here." />
            )}
            {transactions.map((t) => (
              <Card key={t.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                      <TypeIcon type={t.type} className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{t.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {t.merchantName} · {t.instrumentLabel} · {fmtDateTime(t.createdAt)}
                      </p>
                      {t.failureReason && <p className="text-xs text-destructive">{t.failureReason}</p>}
                      {t.refundedAmount > 0 && (
                        <p className="text-xs text-muted-foreground">Refunded {fmtMoney(t.refundedAmount)}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold">{fmtMoney(t.amount, t.currency)}</span>
                    <StatusBadge status={t.status} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="developer">
            <DeveloperTab userVerified={user.emailVerified} />
          </TabsContent>
        </Tabs>
      </div>
    </PageShell>
  );
}
