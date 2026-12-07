'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { PageShell } from '@/components/layout/app-shell';
import { StatusBadge, TypeIcon, fmtMoney, fmtDate, fmtDateTime } from '@/components/payments/shared';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api, DUMMY_MODE, methodTypeLabel } from '@/lib/api';
import { useSession } from '@/hooks/use-session';
import type { PaymentInstrument, PaymentMethodRequest, PaymentMethodType, Transaction } from '@/lib/types';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  Landmark,
  Loader2,
  MailWarning,
  Plus,
  Wallet,
} from 'lucide-react';

const BANKS = ['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank', 'Kotak Mahindra', 'Punjab National Bank'];

export default function DashboardPage() {
  const { user, loading } = useSession();
  const router = useRouter();
  const [requests, setRequests] = useState<PaymentMethodRequest[]>([]);
  const [instruments, setInstruments] = useState<PaymentInstrument[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const [r, i, t] = await Promise.all([
          api.getMyRequests(user.id),
          api.getMyInstruments(user.id),
          api.getMyTransactions(user.id),
        ]);
        setRequests(r);
        setInstruments(i);
        setTransactions(t);
      } finally {
        setDataLoading(false);
      }
    })();
  }, [user]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const totalPaid = transactions
    .filter((t) => t.status === 'SUCCESS')
    .reduce((s, t) => s + t.amount, 0);

  return (
    <PageShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Hello, {user.fullName.split(' ')[0]}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your payment methods, requests and transaction history.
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
              <MailWarning className="h-4 w-4" /> Verify your email to request a credit or debit card.
            </p>
            <Button asChild size="sm" variant="outline" className="border-amber-400 text-amber-900 hover:bg-amber-100">
              <Link href="/verify-email">Verify now</Link>
            </Button>
          </div>
        )}

        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard icon={<Wallet className="h-5 w-5" />} label="Active payment methods" value={String(instruments.length)} />
          <StatCard icon={<Loader2 className="h-5 w-5" />} label="Pending requests" value={String(requests.filter((r) => r.status === 'PENDING').length)} />
          <StatCard icon={<CheckCircle2 className="h-5 w-5" />} label="Total paid (successful)" value={fmtMoney(totalPaid)} accent />
        </div>

        <Tabs defaultValue="methods" className="space-y-4">
          <TabsList>
            <TabsTrigger value="methods">Payment methods</TabsTrigger>
            <TabsTrigger value="requests">My requests</TabsTrigger>
            <TabsTrigger value="transactions">Transactions</TabsTrigger>
          </TabsList>

          <TabsContent value="methods" className="space-y-4">
            <NewRequestDialog
              userVerified={user.emailVerified}
              existing={requests}
              onCreated={(r) => setRequests((prev) => [...prev, r])}
            />
            {instruments.length === 0 && !dataLoading && (
              <EmptyState
                title="No approved payment methods yet"
                body="Request a credit card, debit card or UPI handle below. Once an admin approves it, it becomes payable."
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
                    <p className="font-mono text-sm font-semibold tracking-wide text-foreground">
                      {inst.displayLabel}
                    </p>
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
            {requests
              .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))
              .map((r) => (
                <Card key={r.id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                    <div className="flex items-center gap-4">
                      <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <TypeIcon type={r.type} />
                      </div>
                      <div>
                        <p className="font-semibold">{methodTypeLabel(r.type)}</p>
                        <p className="text-xs text-muted-foreground">
                          {r.type === 'UPI'
                            ? r.upiId
                            : `${r.bankName} •• ${(r.cardNumber ?? '').slice(-4)}`}{' '}
                          · Requested {fmtDate(r.requestedAt)}
                        </p>
                        {r.adminNote && r.status === 'REJECTED' && (
                          <p className="mt-1 text-xs font-medium text-destructive">Reason: {r.adminNote}</p>
                        )}
                      </div>
                    </div>
                    <StatusBadge status={r.status} />
                  </CardContent>
                </Card>
              ))}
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
                      <TypeIcon type={t.type} className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{t.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {t.merchantName} · {t.instrumentLabel} · {fmtDateTime(t.createdAt)}
                      </p>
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
        </Tabs>
      </div>
    </PageShell>
  );
}

function StatCard({ icon, label, value, accent }: { icon: React.ReactNode; label: string; value: string; accent?: boolean }) {
  return (
    <Card className={accent ? 'border-accent/30 bg-accent/5' : ''}>
      <CardContent className="flex items-center gap-4 py-4">
        <div className={`flex h-11 w-11 items-center justify-center rounded-lg ${accent ? 'bg-accent text-white' : 'bg-primary/10 text-primary'}`}>
          {icon}
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="text-xl font-bold">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card/60 px-6 py-10 text-center">
      <p className="font-semibold text-foreground">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>
    </div>
  );
}

function NewRequestDialog({
  userVerified,
  existing,
  onCreated,
}: {
  userVerified: boolean;
  existing: PaymentMethodRequest[];
  onCreated: (r: PaymentMethodRequest) => void;
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<PaymentMethodType>('CREDIT_CARD');
  const [form, setForm] = useState({
    cardHolderName: '',
    cardNumber: '',
    expiryMonth: '',
    expiryYear: '',
    cvv: '',
    upiId: '',
    bankName: BANKS[0],
    dailyLimit: '50000',
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { user } = useSession();

  const alreadyPending = useMemo(
    () => existing.some((r) => r.status === 'PENDING' && r.type === type),
    [existing, type]
  );

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!user) return setError('Please sign in first.');

    if (type !== 'UPI' && !userVerified) {
      return setError('Email verification is required before requesting a card. Verify your email first.');
    }
    if (type === 'UPI') {
      if (!/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(form.upiId)) return setError('Enter a valid UPI ID, e.g. name@bank.');
    } else {
      const digits = form.cardNumber.replace(/\s/g, '');
      if (!/^\d{16}$/.test(digits)) return setError('Card number must be 16 digits.');
      if (form.cardHolderName.trim().length < 3) return setError('Enter the card holder name.');
      const mm = Number(form.expiryMonth);
      if (!/^\d{2}$/.test(form.expiryMonth) || mm < 1 || mm > 12) return setError('Expiry month must be 01–12.');
      if (!/^\d{4}$/.test(form.expiryYear) || Number(form.expiryYear) < new Date().getFullYear())
        return setError('Expiry year must be valid and in the future.');
      if (!/^\d{3,4}$/.test(form.cvv)) return setError('CVV must be 3 or 4 digits.');
    }
    const limit = Number(form.dailyLimit);
    if (!Number.isFinite(limit) || limit < 500) return setError('Daily limit must be at least ₹500.');

    setBusy(true);
    try {
      const created = await api.createRequest({
        userId: user.id,
        userName: user.fullName,
        userEmail: user.email,
        type,
        cardHolderName: type === 'UPI' ? undefined : form.cardHolderName.trim(),
        cardNumber: type === 'UPI' ? undefined : form.cardNumber.replace(/\s/g, ''),
        expiryMonth: type === 'UPI' ? undefined : form.expiryMonth,
        expiryYear: type === 'UPI' ? undefined : form.expiryYear,
        cvv: type === 'UPI' ? undefined : form.cvv,
        upiId: type === 'UPI' ? form.upiId.trim() : undefined,
        bankName: form.bankName,
        dailyLimit: limit,
      });
      onCreated(created);
      setOpen(false);
      setForm((f) => ({ ...f, cardNumber: '', cvv: '', upiId: '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit request.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="w-fit gap-2">
          <Plus className="h-4 w-4" /> Request payment method
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Request a payment method</DialogTitle>
          <DialogDescription>
            An admin reviews every request. Once approved, the method becomes payable at any merchant.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {(['CREDIT_CARD', 'DEBIT_CARD', 'UPI'] as PaymentMethodType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`flex flex-col items-center gap-1.5 rounded-lg border px-3 py-3 text-xs font-medium transition ${
                  type === t
                    ? 'border-primary bg-primary/5 text-primary ring-1 ring-primary'
                    : 'border-border text-muted-foreground hover:bg-secondary'
                }`}
              >
                {t === 'UPI' ? <Landmark className="h-5 w-5" /> : <CreditCard className="h-5 w-5" />}
                {methodTypeLabel(t)}
              </button>
            ))}
          </div>

          {type !== 'UPI' && !userVerified && (
            <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Card requests need a verified email. Please verify your email first.
            </p>
          )}

          {type === 'UPI' ? (
            <div className="space-y-1.5">
              <Label htmlFor="upiId">UPI ID</Label>
              <Input id="upiId" placeholder="yourname@bank" value={form.upiId} onChange={set('upiId')} />
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="cardHolderName">Card holder name</Label>
                <Input id="cardHolderName" placeholder="Name on card" value={form.cardHolderName} onChange={set('cardHolderName')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cardNumber">Card number</Label>
                <Input
                  id="cardNumber"
                  inputMode="numeric"
                  placeholder="1234 5678 9012 3456"
                  value={form.cardNumber}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      cardNumber: e.target.value
                        .replace(/\D/g, '')
                        .slice(0, 16)
                        .replace(/(.{4})/g, '$1 ')
                        .trim(),
                    }))
                  }
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="expiryMonth">Exp. month</Label>
                  <Input id="expiryMonth" placeholder="09" maxLength={2} value={form.expiryMonth} onChange={(e) => setForm((f) => ({ ...f, expiryMonth: e.target.value.replace(/\D/g, '') }))} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="expiryYear">Exp. year</Label>
                  <Input id="expiryYear" placeholder="2029" maxLength={4} value={form.expiryYear} onChange={(e) => setForm((f) => ({ ...f, expiryYear: e.target.value.replace(/\D/g, '') }))} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cvv">CVV</Label>
                  <Input id="cvv" type="password" placeholder="•••" maxLength={4} value={form.cvv} onChange={(e) => setForm((f) => ({ ...f, cvv: e.target.value.replace(/\D/g, '') }))} />
                </div>
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Bank</Label>
              <Select value={form.bankName} onValueChange={(v) => setForm((f) => ({ ...f, bankName: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {BANKS.map((b) => (
                    <SelectItem key={b} value={b}>{b}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dailyLimit">Daily limit (₹)</Label>
              <Input id="dailyLimit" inputMode="numeric" value={form.dailyLimit} onChange={(e) => setForm((f) => ({ ...f, dailyLimit: e.target.value.replace(/\D/g, '') }))} />
            </div>
          </div>

          {alreadyPending && (
            <p className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <AlertCircle className="h-3.5 w-3.5" /> You already have a pending {methodTypeLabel(type)} request.
            </p>
          )}
          {error && (
            <p className="flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" /> {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy || alreadyPending} className="gap-2">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Submit request
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
