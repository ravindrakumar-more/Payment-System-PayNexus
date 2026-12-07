'use client';

import { cn } from '@/lib/utils';
import { DEMO_ADMIN_EMAIL, DEMO_PASSWORD, DEMO_USER_EMAIL, DUMMY_MODE } from '@/lib/config';
import { ShieldCheck, Sparkles, ArrowRight, Lock } from 'lucide-react';

export function BrandMark({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary shadow-md shadow-primary/25">
        <ShieldCheck className="h-5 w-5 text-primary-foreground" strokeWidth={2.2} />
      </div>
      <div className="leading-tight">
        <span className="text-lg font-bold tracking-tight text-foreground">PayNexus</span>
        <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">
          Payments Platform
        </span>
      </div>
    </div>
  );
}

export function DummyModeBanner() {
  if (!DUMMY_MODE) return null;
  return (
    <div className="flex items-start gap-2 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-xs text-foreground">
      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
      <p>
        <span className="font-semibold">Dummy data mode is ON.</span> All data lives in this
        browser only — no backend needed. Use{' '}
        <span className="font-semibold">{DEMO_USER_EMAIL}</span> (user) or{' '}
        <span className="font-semibold">{DEMO_ADMIN_EMAIL}</span> (admin)
        {DEMO_PASSWORD ? (
          <>
            , password <span className="font-semibold">{DEMO_PASSWORD}</span>.
          </>
        ) : (
          <> — set NEXT_PUBLIC_DEMO_PASSWORD in .env.local to enable the demo accounts.</>
        )}
      </p>
    </div>
  );
}

export function AuthLayout({
  children,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex min-h-screen">
      {/* Left brand panel */}
      <div className="relative hidden w-[45%] flex-col justify-between overflow-hidden bg-primary p-10 lg:flex">
        <div className="absolute inset-0 bg-grid-blue opacity-20" />
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-accent/25 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-blue-300/20 blur-3xl" />
        <BrandMark className="relative [&_span:first-child]:text-white [&_span:last-child]:text-orange-300 [&_div:first-child]:bg-white/15" />
        <div className="relative max-w-md space-y-8">
          <h2 className="text-4xl font-bold leading-tight text-white">
            Payments, from request to receipt — in one platform.
          </h2>
          <ul className="space-y-4">
            {[
              'Register and verify your email in seconds',
              'Request a credit card, debit card or UPI handle',
              'Admin approves — you start paying any merchant',
              'One Payment API any e-commerce system can integrate',
            ].map((t) => (
              <li key={t} className="flex items-center gap-3 text-sm text-blue-100">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent/90">
                  <ArrowRight className="h-3.5 w-3.5 text-white" strokeWidth={3} />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative flex items-center gap-2 text-xs text-blue-200/80">
          <Lock className="h-3.5 w-3.5" /> 256-bit encryption · PCI-DSS style flows · For
          learning &amp; testing
        </p>
      </div>

      {/* Right form panel */}
      <div className="flex flex-1 items-center justify-center bg-background px-4 py-10">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <BrandMark />
          </div>
          <h1 className="text-2xl font-bold text-foreground">{title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
          <div className="mt-8 space-y-5">{children}</div>
        </div>
      </div>
    </div>
  );
}
