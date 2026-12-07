'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BrandMark } from '@/components/auth/auth-shell';
import { TypeIcon, fmtMoney, fmtDateTime } from '@/components/payments/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Separator } from '@/components/ui/separator';
import { api, DUMMY_MODE } from '@/lib/api';
import { useSession } from '@/hooks/use-session';
import type { PaymentInstrument, Transaction } from '@/lib/types';
import { CheckCircle2, Loader2, Lock, ShoppingBag, XCircle } from 'lucide-react';

/** Demo merchant catalog — stand-in for your existing e-commerce service. */
const PRODUCTS = [
  { id: 'prd_1', name: 'Noise-Cancelling Headphones', price: 4999 },
  { id: 'prd_2', name: 'Mechanical Keyboard', price: 2999 },
  { id: 'prd_3', name: 'Grocery Essentials Pack', price: 649 },
  { id: 'prd_4', name: 'Streaming Premium (1 year)', price: 1499 },
];

const MERCHANT = { id: 'mrc_shopkart', name: 'ShopKart' };

export default function CheckoutPage() {
  const { user, loading } = useSession();
  const router = useRouter();
  const [instruments, setInstruments] = useState<PaymentInstrument[]>([]);
  const [selected, setSelected] = useState<string>('');
  const [productId, setProductId] = useState(PRODUCTS[0].id);
  const [txn, setTxn] = useState<Transaction | null>(null);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    api.getMerchantInstruments(user.id, MERCHANT.id).then((i) => {
      setInstruments(i);
      setSelected((s) => s || i[0]?.id || '');
    });
  }, [user]);

  const product = useMemo(() => PRODUCTS.find((p) => p.id === productId)!, [productId]);

  async function pay() {
    if (!user || !selected) return;
    setPaying(true);
    setError(null);
    try {
      const result = await api.pay({
        userId: user.id,
        merchantId: MERCHANT.id,
        merchantName: MERCHANT.name,
        orderId: `ORD-${Date.now().toString().slice(-6)}`,
        description: `Order for ${product.name}`,
        amount: product.price,
        instrumentId: selected,
      });
      setTxn(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed.');
    } finally {
      setPaying(false);
    }
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  /* ---------- Payment result screen ---------- */
  if (txn) {
    const ok = txn.status === 'SUCCESS';
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md text-center">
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
                  ? `${fmtMoney(txn.amount, txn.currency)} paid to ${txn.merchantName}`
                  : txn.failureReason ?? 'The payment could not be completed.'}
              </p>
            </div>
            <div className="rounded-lg bg-secondary p-4 text-left text-xs space-y-1.5">
              <Row k="Payment ID" v={txn.paymentId} />
              <Row k="Order" v={txn.orderId} />
              <Row k="Method" v={txn.instrumentLabel} />
              <Row k="Time" v={fmtDateTime(txn.createdAt)} />
            </div>
            <div className="flex flex-col gap-2">
              <Button asChild>
                <Link href="/dashboard">Go to dashboard</Link>
              </Button>
              <Button variant="outline" onClick={() => { setTxn(null); setError(null); }}>
                Make another payment
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  /* ---------- Checkout screen ---------- */
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/70 bg-card">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <BrandMark />
          <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Lock className="h-3.5 w-3.5" /> Secure checkout
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-accent">Demo merchant</p>
        <h1 className="text-2xl font-bold">Checkout with {MERCHANT.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          This page mimics how any e-commerce app embeds PayNexus — the same flow the Payment API powers.
        </p>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px]">
          {/* Order summary */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShoppingBag className="h-4.5 w-4.5 text-primary" /> Order summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {PRODUCTS.map((p) => (
                <label
                  key={p.id}
                  className={`flex cursor-pointer items-center justify-between rounded-lg border px-4 py-3 transition ${
                    productId === p.id ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:bg-secondary'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="product"
                      checked={productId === p.id}
                      onChange={() => setProductId(p.id)}
                      className="h-4 w-4 accent-[hsl(221_83%_38%)]"
                    />
                    <span className="text-sm font-medium">{p.name}</span>
                  </span>
                  <span className="text-sm font-semibold">{fmtMoney(p.price)}</span>
                </label>
              ))}
              <Separator className="my-4" />
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Amount payable</span>
                <span className="text-lg font-bold text-primary">{fmtMoney(product.price)}</span>
              </div>
            </CardContent>
          </Card>

          {/* Payment methods */}
          <Card className="h-fit">
            <CardHeader>
              <CardTitle className="text-base">Pay with</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {instruments.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                  No approved payment methods.
                  <Link href="/dashboard" className="mt-1 block font-semibold text-primary hover:underline">
                    Request one from your dashboard
                  </Link>
                </div>
              ) : (
                <RadioGroup value={selected} onValueChange={setSelected} className="space-y-2">
                  {instruments.map((inst) => (
                    <label
                      key={inst.id}
                      className={`flex items-center gap-3 rounded-lg border px-4 py-3 transition cursor-pointer ${
                        selected === inst.id ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:bg-secondary'
                      }`}
                    >
                      <RadioGroupItem value={inst.id} />
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <TypeIcon type={inst.type} className="h-4.5 w-4.5" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-semibold">{inst.displayLabel}</p>
                        <p className="text-xs text-muted-foreground">{inst.bankName}</p>
                      </div>
                    </label>
                  ))}
                </RadioGroup>
              )}

              {DUMMY_MODE && (
                <p className="rounded-lg bg-accent/10 px-3 py-2 text-xs text-foreground">
                  Demo rule: any amount ending in <b>.01</b> (e.g. ₹1001) fails — other payments succeed.
                </p>
              )}
              {error && (
                <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
              )}

              <Button
                className="w-full gap-2 bg-accent text-base hover:bg-accent/90"
                disabled={!selected || paying}
                onClick={pay}
              >
                {paying ? <Loader2 className="h-5 w-5 animate-spin" /> : <Lock className="h-4 w-4" />}
                {paying ? 'Processing payment…' : `Pay ${fmtMoney(product.price)}`}
              </Button>
              <p className="text-center text-[11px] text-muted-foreground">
                By paying you agree to the demo terms. No real money moves.
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-muted-foreground">{k}</span>
      <span className="font-mono font-medium">{v}</span>
    </div>
  );
}
