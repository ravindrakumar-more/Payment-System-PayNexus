'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ErrorNote, FullPageSpinner, StatusBadge, fmtDateTime, fmtMoney } from '@/components/payments/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { DemoVerifyResult } from '@/lib/types';
import { CheckCircle2, ShieldAlert, ShieldCheck, ShoppingCart, XCircle } from 'lucide-react';

export default function CheckoutResultPage() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <CheckoutResult />
    </Suspense>
  );
}

/**
 * ShopKart's callbackUrl. A real merchant would verify the signature on its
 * server; ShopKart's "server" is POST /demo-store/verify.
 */
function CheckoutResult() {
  const params = useSearchParams();
  const sessionId = params.get('paynexus_session_id') ?? '';
  const paymentId = params.get('paynexus_payment_id') ?? '';
  const orderId = params.get('paynexus_order_id') ?? '';
  const status = params.get('status') ?? '';
  const signature = params.get('paynexus_signature') ?? '';

  const [result, setResult] = useState<DemoVerifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sessionId || !orderId || !status || !signature) {
      setError('This page expects the PayNexus redirect parameters (session, order, status and signature).');
      setLoading(false);
      return;
    }
    api
      .verifyDemoPayment({ sessionId, paymentId: paymentId || undefined, orderId, status, signature })
      .then(setResult)
      .catch((err: unknown) => setError(errorMessage(err, 'Could not verify the payment.')))
      .finally(() => setLoading(false));
  }, [sessionId, paymentId, orderId, status, signature]);

  if (loading) return <FullPageSpinner />;

  const paid = result?.valid && status === 'SUCCESS';
  const outcome =
    status === 'SUCCESS'
      ? 'Payment received — your order is confirmed.'
      : status === 'CANCELLED'
        ? 'You cancelled the payment. Your order was not placed.'
        : 'The payment failed. Your order was not placed.';

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/70 bg-card">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-2.5 px-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-white">
            <ShoppingCart className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight">ShopKart</span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <Card className="mx-auto max-w-md text-center">
          <CardContent className="space-y-4 py-10">
            <div
              className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${
                paid ? 'bg-success/15 text-success' : 'bg-destructive/15 text-destructive'
              }`}
            >
              {paid ? <CheckCircle2 className="h-9 w-9" /> : <XCircle className="h-9 w-9" />}
            </div>
            <div>
              <h1 className="text-xl font-bold">
                {error ? 'Verification failed' : paid ? 'Order confirmed' : status === 'CANCELLED' ? 'Order cancelled' : 'Order not placed'}
              </h1>
              {!error && <p className="mt-1 text-sm text-muted-foreground">{outcome}</p>}
            </div>

            <ErrorNote message={error} />

            {result && (
              <p
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${
                  result.valid ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'
                }`}
              >
                {result.valid ? <ShieldCheck className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
                {result.valid ? 'Signature verified ✓' : 'Signature INVALID — do not fulfil this order'}
              </p>
            )}

            <div className="space-y-1.5 rounded-lg bg-secondary p-4 text-left text-xs">
              <Row k="Order" v={orderId || '—'} />
              <Row k="Status" v={status || '—'} />
              <Row k="Session" v={sessionId || '—'} />
              <Row k="Payment ID" v={paymentId || '—'} />
              {result?.payment && (
                <>
                  <Row k="Amount" v={fmtMoney(result.payment.amount, result.payment.currency)} />
                  <Row k="Method" v={result.payment.instrumentLabel} />
                  <Row k="Time" v={fmtDateTime(result.payment.createdAt)} />
                </>
              )}
            </div>
            {result?.payment && (
              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                Payment record: <StatusBadge status={result.payment.status} />
              </div>
            )}
            {result?.payment?.failureReason && (
              <p className="text-xs text-destructive">{result.payment.failureReason}</p>
            )}

            <div className="flex flex-col gap-2">
              <Button asChild>
                <Link href="/checkout">Back to ShopKart</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/dashboard">Go to PayNexus dashboard</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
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
