'use client';

import Link from 'next/link';
import { BrandMark } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { useSession } from '@/hooks/use-session';
import { DUMMY_MODE } from '@/lib/api';
import { methodTypeLabel } from '@/lib/api';
import type { PaymentMethodType } from '@/lib/types';
import { CreditCard, Landmark, ArrowRight, ShieldCheck, Webhook, LayoutDashboard, Wallet, Sparkles } from 'lucide-react';

export default function Home() {
  const { user } = useSession();
  const href = user ? (user.role === 'ADMIN' ? '/admin' : '/dashboard') : '/register';

  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <BrandMark />
          <nav className="flex items-center gap-2">
            {user ? (
              <Button asChild>
                <Link href={href}>Open dashboard</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost">
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild>
                  <Link href="/register">Get started</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-blue [mask-image:radial-gradient(ellipse_60%_50%_at_50%,black,transparent)]" />
        <div className="relative mx-auto max-w-7xl px-4 py-24 text-center sm:px-6">
          {DUMMY_MODE && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-3.5 py-1 text-xs font-semibold text-accent">
              <Sparkles className="h-3.5 w-3.5" /> Running in dummy-data mode — no backend required
            </span>
          )}
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">
            Payments from request{' '}
            <span className="relative whitespace-nowrap text-primary">
              to receipt
              <svg className="absolute -bottom-2 left-0 w-full text-accent" viewBox="0 0 200 9" fill="none" preserveAspectRatio="none">
                <path d="M0 6.5C40 1.5 120 1.5 200 6.5" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </span>{' '}
            — one platform.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground sm:text-lg">
            Register, request a credit card, debit card or UPI, get admin approval, and pay any merchant
            through one simple Payment API — a Stripe/Razorpay-style flow built for learning and testing.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg" className="gap-2 text-base">
              <Link href={href}>
                {user ? 'Go to dashboard' : 'Create free account'} <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="gap-2 text-base">
              <Link href="/checkout">Try merchant checkout</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Flow */}
      <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: <LayoutDashboard className="h-6 w-6" />,
              title: '1 · Register & verify',
              body: 'Users sign up with email. A beautifully branded verification email confirms the address before anything else.',
            },
            {
              icon: <CreditCard className="h-6 w-6" />,
              title: '2 · Request & get approved',
              body: 'Request a credit card, debit card or UPI handle. An admin approves or rejects from the admin console — the user is notified by email.',
            },
            {
              icon: <Webhook className="h-6 w-6" />,
              title: '3 · Pay any merchant',
              body: 'Approved methods work at any integrated store through the standalone Payment API — the same contract a real gateway exposes.',
            },
          ].map((s) => (
            <div key={s.title} className="group rounded-2xl border border-border bg-card p-6 transition hover:-translate-y-1 hover:shadow-lg hover:shadow-primary/5">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">
                {s.icon}
              </div>
              <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
            </div>
          ))}
        </div>

        {/* Methods strip */}
        <div className="mt-16 rounded-3xl bg-primary px-6 py-12 text-center sm:px-12">
          <h2 className="text-2xl font-bold text-white sm:text-3xl">Every method your users need</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-blue-200">
            Requests, admin approval, limits and payments — handled end to end for all three.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {(['CREDIT_CARD', 'DEBIT_CARD', 'UPI'] as PaymentMethodType[]).map((t) => (
              <span key={t} className="flex items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-sm font-semibold text-white">
                {t === 'UPI' ? <Landmark className="h-4 w-4 text-orange-300" /> : <Wallet className="h-4 w-4 text-orange-300" />}
                {methodTypeLabel(t)}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-16 flex flex-col items-center gap-3 text-center">
          <ShieldCheck className="h-8 w-8 text-success" />
          <p className="max-w-md text-sm text-muted-foreground">
            Educational project. All payments are simulated — no real money moves, no real card data leaves your browser.
          </p>
        </div>
      </section>

      <footer className="border-t border-border bg-card py-8 text-center text-xs text-muted-foreground">
        PayNexus — demo payments platform for learning & testing.
      </footer>
    </div>
  );
}
