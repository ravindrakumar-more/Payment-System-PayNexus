'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthLayout, BrandMark, DummyModeBanner } from '@/components/auth/auth-shell';
import { LoginForm } from '@/components/auth/login-form';
import { FullPageSpinner } from '@/components/payments/shared';
import { safeNextPath } from '@/lib/session';

export default function LoginPage() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const router = useRouter();
  const params = useSearchParams();
  const rawNext = params.get('next');
  const next = safeNextPath(rawNext, '');
  const registerHref = next ? `/register?next=${encodeURIComponent(next)}` : '/register';

  return (
    <AuthLayout
      title="Welcome back"
      subtitle={
        next.startsWith('/pay')
          ? 'Sign in to PayNexus to complete your payment.'
          : 'Sign in to manage your payment methods and transactions.'
      }
    >
      <DummyModeBanner />
      <LoginForm
        onSuccess={(s) => router.push(next || (s.user.role === 'ADMIN' ? '/admin' : '/dashboard'))}
      />
      <p className="text-center text-sm text-muted-foreground">
        New to PayNexus?{' '}
        <Link href={registerHref} className="font-semibold text-primary hover:underline">
          Create an account
        </Link>
      </p>
      <BrandMark className="justify-center lg:hidden" />
    </AuthLayout>
  );
}
