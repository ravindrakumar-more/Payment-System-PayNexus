'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ModeBadge } from '@/components/layout/app-shell';
import { ErrorNote, FullPageSpinner, fmtMoney } from '@/components/payments/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useSession } from '@/hooks/use-session';
import type { DemoProduct } from '@/lib/types';
import { ArrowRight, Loader2, ShoppingBag, ShoppingCart } from 'lucide-react';

/**
 * ShopKart — a tiny demo merchant. It behaves like any e-commerce site:
 * its "server" (POST /demo-store/orders) creates a PayNexus checkout session
 * and the browser is redirected to the hosted checkout page (/pay).
 */
export default function CheckoutPage() {
  const { user, loading } = useSession();
  const router = useRouter();
  const [products, setProducts] = useState<DemoProduct[]>([]);
  const [productId, setProductId] = useState('');
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace('/login?next=%2Fcheckout');
  }, [loading, user, router]);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    api
      .getDemoProducts()
      .then((p) => {
        setProducts(p);
        setProductId((id) => id || p[0]?.id || '');
      })
      .catch((err: unknown) => setError(errorMessage(err, 'Could not load products.')))
      .finally(() => setLoadingProducts(false));
  }, [userId]);

  async function placeOrder() {
    if (!productId) return;
    setPlacing(true);
    setError(null);
    try {
      const order = await api.createDemoOrder(productId);
      window.location.assign(order.checkoutUrl);
    } catch (err) {
      setError(errorMessage(err, 'Could not place the order.'));
      setPlacing(false);
    }
  }

  if (loading || !user) return <FullPageSpinner />;

  const product = products.find((p) => p.id === productId);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/70 bg-card">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-white">
              <ShoppingCart className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">ShopKart</span>
          </div>
          <div className="flex items-center gap-3">
            <ModeBadge className="hidden sm:block" />
            <Link href="/dashboard" className="text-sm font-medium text-primary hover:underline">
              PayNexus dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-accent">Demo merchant</p>
        <h1 className="text-2xl font-bold">ShopKart store</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          ShopKart integrates the PayNexus Gateway like any e-commerce site: its server creates a checkout session and
          sends you to the PayNexus hosted checkout. After paying you come back here with a signed result.
        </p>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShoppingBag className="h-4 w-4 text-primary" /> Pick a product
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {loadingProducts && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
              {products.map((p) => (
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
            </CardContent>
          </Card>

          <Card className="h-fit">
            <CardHeader>
              <CardTitle className="text-base">Order summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{product?.name ?? '—'}</span>
                <span className="font-medium">{product ? fmtMoney(product.price) : '—'}</span>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Total</span>
                <span className="text-lg font-bold text-primary">{product ? fmtMoney(product.price) : '—'}</span>
              </div>
              <p className="rounded-lg bg-accent/10 px-3 py-2 text-xs text-foreground">
                Demo rule: amounts ending in <b>01</b>, e.g. ₹1,001, are declined by the simulated issuer — pick the
                decline-test product to try the failure path.
              </p>
              <ErrorNote message={error} />
              <Button
                className="w-full gap-2 bg-accent text-base hover:bg-accent/90"
                disabled={!product || placing}
                onClick={placeOrder}
              >
                {placing ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                {placing ? 'Creating checkout…' : 'Pay with PayNexus'}
              </Button>
              <p className="text-center text-[11px] text-muted-foreground">No real money moves.</p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
