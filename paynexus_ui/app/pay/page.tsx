'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { BrandMark } from '@/components/auth/auth-shell';
import { ModeBadge } from '@/components/layout/app-shell';
import { ErrorNote, FullPageSpinner, TypeIcon, fmtDateTime, fmtMoney } from '@/components/payments/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Separator } from '@/components/ui/separator';
import { api } from '@/lib/api';
import { ApiError, errorMessage } from '@/lib/errors';
import { useSession } from '@/hooks/use-session';
import type { HostedInstruments, HostedReturnStatus, HostedSession, Transaction } from '@/lib/types';
import { CheckCircle2, Clock, Loader2, Lock, LogIn, ShieldCheck, Wallet, XCircle } from 'lucide-react';

const REDIRECT_DELAY_MS = 2000;

export default function PayPage() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <HostedCheckout />
    </Suspense>
  );
}

function useCountdown(expiresAt: string | undefined): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return expiresAt ? Math.max(0, Date.parse(expiresAt) - now) : 0;
}

function HostedCheckout() {
  const params = useSearchParams();
  const sessionId = params.get('session') ?? '';
  const { user, loading: sessionLoading } = useSession();

  const [checkout, setCheckout] = useState<HostedSession | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [wallet, setWallet] = useState<HostedInstruments | null>(null);
  const [selected, setSelected] = useState('');
  const [paying, setPaying] = useState(false);
  const [returning, setReturning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ payment: Transaction; redirectUrl: string | null } | null>(null);

  const remainingMs = useCountdown(checkout?.expiresAt);

  const loadSession = useCallback(async () => {
    if (!sessionId) {
      setLoadError('This checkout link is missing its session id.');
      return;
    }
    try {
      setCheckout(await api.getHostedSession(sessionId));
    } catch (err) {
      setLoadError(errorMessage(err, 'Checkout session not found.'));
    }
  }, [sessionId]);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    api
      .getHostedInstruments()
      .then((w) => {
        setWallet(w);
        setSelected((s) => s || w.instruments[0]?.id || '');
      })
      .catch((err: unknown) => setError(errorMessage(err, 'Could not load your payment methods.')));
  }, [userId]);

  // Successful payment: send the customer back to the merchant after a short pause.
  useEffect(() => {
    if (result?.payment.status === 'SUCCESS' && result.redirectUrl) {
      const url = result.redirectUrl;
      const t = setTimeout(() => window.location.assign(url), REDIRECT_DELAY_MS);
      return () => clearTimeout(t);
    }
  }, [result]);

  async function pay() {
    if (!selected || !checkout) return;
    setPaying(true);
    setError(null);
    try {
      const r = await api.payHostedSession(checkout.id, selected);
      setResult(r);
      if (r.payment.status !== 'SUCCESS') {
        // Balance did not change on failure, but refresh anyway for accuracy.
        api.getHostedInstruments().then(setWallet).catch(() => undefined);
      }
    } catch (err) {
      setError(errorMessage(err, 'Payment failed.'));
      if (err instanceof ApiError && (err.code === 'session_expired' || err.code === 'session_completed')) {
        void loadSession();
      }
    } finally {
      setPaying(false);
    }
  }

  async function backToMerchant(status: HostedReturnStatus) {
    if (!checkout) return;
    setReturning(true);
    setError(null);
    try {
      const { redirectUrl } = await api.returnToMerchant(checkout.id, status);
      window.location.assign(redirectUrl);
    } catch (err) {
      setError(errorMessage(err, 'Could not return to the merchant.'));
      setReturning(false);
    }
  }

  if (sessionLoading || (!checkout && !loadError)) return <FullPageSpinner />;

  const loginHref = `/login?next=${encodeURIComponent(`/pay?session=${sessionId}`)}`;
  const registerHref = `/register?next=${encodeURIComponent(`/pay?session=${sessionId}`)}`;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/70 bg-card">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4">
          <BrandMark />
          <div className="flex items-center gap-3">
            <ModeBadge className="hidden sm:block" />
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Lock className="h-3.5 w-3.5" /> Secure checkout
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10">
        {loadError || !checkout ? (
          <StatusCard tone="error" title="Checkout unavailable" body={loadError ?? 'Checkout session not found.'} />
        ) : result ? (
          <ResultView
            result={result}
            checkout={checkout}
            returning={returning}
            error={error}
            onRetry={() => {
              setResult(null);
              setError(null);
            }}
            onReturn={() => backToMerchant('FAILED')}
          />
        ) : checkout.status !== 'CREATED' || remainingMs === 0 ? (
          <ClosedSession checkout={checkout} expired={checkout.status === 'EXPIRED' || (checkout.status === 'CREATED' && remainingMs === 0)} />
        ) : (
          <div className="grid gap-6 md:grid-cols-[1fr_380px]">
            <OrderSummary checkout={checkout} remainingMs={remainingMs} />

            <Card className="h-fit">
              <CardHeader>
                <CardTitle className="text-base">Pay with PayNexus</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {!user ? (
                  <div className="space-y-3 text-center">
                    <p className="text-sm text-muted-foreground">
                      Sign in to your PayNexus account to pay with one of your approved cards or UPI handles.
                    </p>
                    <Button asChild className="w-full gap-2">
                      <Link href={loginHref}>
                        <LogIn className="h-4 w-4" /> Sign in to pay
                      </Link>
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      New here?{' '}
                      <Link href={registerHref} className="font-semibold text-primary hover:underline">
                        Create an account
                      </Link>
                    </p>
                  </div>
                ) : !wallet ? (
                  <Loader2 className="mx-auto h-5 w-5 animate-spin text-primary" />
                ) : (
                  <>
                    <p className="text-xs text-muted-foreground">
                      Signed in as <span className="font-medium text-foreground">{user.email}</span>
                    </p>
                    <div className="flex items-center justify-between rounded-lg bg-secondary px-3 py-2 text-sm">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <Wallet className="h-4 w-4" /> Wallet balance
                      </span>
                      <span className={`font-semibold ${wallet.walletBalance < checkout.amount ? 'text-destructive' : ''}`}>
                        {fmtMoney(wallet.walletBalance)}
                      </span>
                    </div>

                    {wallet.instruments.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                        No approved payment methods.
                        <Link href="/dashboard" className="mt-1 block font-semibold text-primary hover:underline">
                          Request one from your dashboard
                        </Link>
                      </div>
                    ) : (
                      <RadioGroup value={selected} onValueChange={setSelected} className="space-y-2">
                        {wallet.instruments.map((inst) => (
                          <label
                            key={inst.id}
                            className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition ${
                              selected === inst.id ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:bg-secondary'
                            }`}
                          >
                            <RadioGroupItem value={inst.id} />
                            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                              <TypeIcon type={inst.type} className="h-4 w-4" />
                            </div>
                            <div className="flex-1">
                              <p className="text-sm font-semibold">{inst.displayLabel}</p>
                              <p className="text-xs text-muted-foreground">
                                {inst.bankName} · limit {fmtMoney(inst.dailyLimit)}/day
                              </p>
                            </div>
                          </label>
                        ))}
                      </RadioGroup>
                    )}

                    <p className="rounded-lg bg-accent/10 px-3 py-2 text-xs text-foreground">
                      Demo rules: amounts ending in <b>01</b>, e.g. ₹1,001, are declined. Payments are debited from
                      your wallet and must fit within the method&apos;s daily limit.
                    </p>
                    <ErrorNote message={error} />

                    <Button
                      className="w-full gap-2 bg-accent text-base hover:bg-accent/90"
                      disabled={!selected || paying || returning}
                      onClick={pay}
                    >
                      {paying ? <Loader2 className="h-5 w-5 animate-spin" /> : <Lock className="h-4 w-4" />}
                      {paying ? 'Processing payment…' : `Pay ${fmtMoney(checkout.amount)}`}
                    </Button>
                    <button
                      type="button"
                      className="w-full text-center text-xs font-medium text-muted-foreground hover:text-foreground hover:underline disabled:opacity-50"
                      disabled={returning || paying}
                      onClick={() => backToMerchant('CANCELLED')}
                    >
                      {returning ? 'Returning…' : `Cancel and return to ${checkout.merchantName}`}
                    </button>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}

function OrderSummary({ checkout, remainingMs }: { checkout: HostedSession; remainingMs: number }) {
  const mins = Math.floor(remainingMs / 60000);
  const secs = Math.floor((remainingMs % 60000) / 1000);
  return (
    <Card className="h-fit">
      <CardHeader>
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">Paying</p>
        <CardTitle className="text-xl">{checkout.merchantName}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground">{checkout.description}</p>
        <div className="space-y-1.5 rounded-lg bg-secondary p-4 text-xs">
          <Row k="Order" v={checkout.orderId} />
          <Row k="Session" v={checkout.id} />
        </div>
        <Separator />
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Amount payable</span>
          <span className="text-2xl font-bold text-primary">{fmtMoney(checkout.amount, checkout.currency)}</span>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5" /> Session expires in {mins}:{String(secs).padStart(2, '0')} (
          {fmtDateTime(checkout.expiresAt)})
        </p>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-success" /> Card details never reach {checkout.merchantName}.
        </p>
      </CardContent>
    </Card>
  );
}

function ResultView({
  result,
  checkout,
  returning,
  error,
  onRetry,
  onReturn,
}: {
  result: { payment: Transaction; redirectUrl: string | null };
  checkout: HostedSession;
  returning: boolean;
  error: string | null;
  onRetry: () => void;
  onReturn: () => void;
}) {
  const { payment, redirectUrl } = result;
  const ok = payment.status === 'SUCCESS';
  return (
    <Card className="mx-auto w-full max-w-md text-center">
      <CardContent className="space-y-4 py-10">
        <div
          className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${
            ok ? 'bg-success/15 text-success' : 'bg-destructive/15 text-destructive'
          }`}
        >
          {ok ? <CheckCircle2 className="h-9 w-9" /> : <XCircle className="h-9 w-9" />}
        </div>
        <div>
          <h1 className="text-xl font-bold">{ok ? 'Payment successful' : 'Payment failed'}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {ok
              ? `${fmtMoney(payment.amount, payment.currency)} paid to ${payment.merchantName}. Returning you to the merchant…`
              : payment.failureReason ?? 'The payment could not be completed.'}
          </p>
        </div>
        <div className="space-y-1.5 rounded-lg bg-secondary p-4 text-left text-xs">
          <Row k="Payment ID" v={payment.paymentId} />
          <Row k="Order" v={payment.orderId} />
          <Row k="Method" v={payment.instrumentLabel} />
          <Row k="Time" v={fmtDateTime(payment.createdAt)} />
        </div>
        <ErrorNote message={error} />
        {ok ? (
          redirectUrl && (
            <Button className="w-full" onClick={() => window.location.assign(redirectUrl)}>
              Return to merchant now
            </Button>
          )
        ) : (
          <div className="flex flex-col gap-2">
            <Button onClick={onRetry}>Try another method</Button>
            <Button variant="outline" onClick={onReturn} disabled={returning}>
              {returning && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Return to {checkout.merchantName}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ClosedSession({ checkout, expired }: { checkout: HostedSession; expired: boolean }) {
  if (checkout.status === 'COMPLETED') {
    return (
      <StatusCard
        tone="success"
        title="Already paid"
        body={`Order ${checkout.orderId} at ${checkout.merchantName} has already been paid. You can close this page.`}
      />
    );
  }
  if (checkout.status === 'CANCELLED') {
    return (
      <StatusCard
        tone="neutral"
        title="Checkout cancelled"
        body={`This checkout for ${checkout.merchantName} was cancelled. Start again from the merchant's site.`}
      />
    );
  }
  return (
    <StatusCard
      tone="neutral"
      title={expired ? 'Checkout expired' : 'Checkout unavailable'}
      body={`This checkout session for ${checkout.merchantName} expired at ${fmtDateTime(checkout.expiresAt)}. Start again from the merchant's site.`}
    />
  );
}

function StatusCard({ tone, title, body }: { tone: 'success' | 'error' | 'neutral'; title: string; body: string }) {
  return (
    <Card className="mx-auto w-full max-w-md text-center">
      <CardContent className="space-y-4 py-10">
        <div
          className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${
            tone === 'success'
              ? 'bg-success/15 text-success'
              : tone === 'error'
                ? 'bg-destructive/15 text-destructive'
                : 'bg-secondary text-muted-foreground'
          }`}
        >
          {tone === 'success' ? <CheckCircle2 className="h-9 w-9" /> : tone === 'error' ? <XCircle className="h-9 w-9" /> : <Clock className="h-9 w-9" />}
        </div>
        <h1 className="text-xl font-bold">{title}</h1>
        <p className="text-sm text-muted-foreground">{body}</p>
        <Button asChild variant="outline">
          <Link href="/dashboard">Go to PayNexus dashboard</Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-muted-foreground">{k}</span>
      <span className="break-all text-right font-mono font-medium">{v}</span>
    </div>
  );
}
