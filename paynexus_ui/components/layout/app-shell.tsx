'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BrandMark } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DUMMY_MODE } from '@/lib/api';
import { resetDummyData } from '@/lib/dummyApi';
import type { User } from '@/lib/types';
import { useSession } from '@/hooks/use-session';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { LogOut, RotateCcw, ShieldCheck, ShoppingBag, UserRound } from 'lucide-react';

export function ModeBadge({ className = '' }: { className?: string }) {
  return DUMMY_MODE ? (
    <span
      className={`rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-[11px] font-semibold text-accent ${className}`}
      title="All data is simulated in this browser (NEXT_PUBLIC_DUMMY_DATA=true)"
    >
      DUMMY DATA MODE
    </span>
  ) : (
    <span
      className={`rounded-full border border-success/40 bg-success/10 px-3 py-1 text-[11px] font-semibold text-success ${className}`}
      title="Calls go to the PayNexus backend (NEXT_PUBLIC_DUMMY_DATA=false)"
    >
      LIVE API
    </span>
  );
}

export function AppHeader({ user }: { user: User }) {
  const { signOut } = useSession();
  const router = useRouter();
  const initials = user.fullName
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-card/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/dashboard">
          <BrandMark />
        </Link>
        <div className="flex items-center gap-3">
          <ModeBadge className="hidden sm:block" />
          {user.role === 'ADMIN' && (
            <Button asChild variant="ghost" size="sm" className="hidden gap-1.5 sm:inline-flex">
              <Link href="/admin">
                <ShieldCheck className="h-4 w-4" /> Admin
              </Link>
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2.5 rounded-full border border-border bg-card px-2 py-1.5 transition hover:bg-secondary">
                <Avatar className="h-7 w-7">
                  <AvatarFallback className="bg-primary text-xs font-bold text-primary-foreground">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden text-sm font-medium sm:block">
                  {user.fullName.split(' ')[0]}
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <p className="text-sm font-semibold">{user.fullName}</p>
                <p className="text-xs font-normal text-muted-foreground">{user.email}</p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {user.role === 'ADMIN' && (
                <DropdownMenuItem onClick={() => router.push('/admin')}>
                  <ShieldCheck className="h-4 w-4" /> Admin console
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => router.push('/dashboard')}>
                <UserRound className="h-4 w-4" /> Dashboard
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push('/checkout')}>
                <ShoppingBag className="h-4 w-4" /> Demo store (ShopKart)
              </DropdownMenuItem>
              {DUMMY_MODE && (
                <DropdownMenuItem
                  onClick={() => {
                    if (window.confirm('Reset all dummy data to the original seeds? You will be signed out.')) {
                      resetDummyData();
                      signOut();
                      router.push('/login');
                    }
                  }}
                >
                  <RotateCcw className="h-4 w-4" /> Reset demo data
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  signOut();
                  router.push('/login');
                }}
                className="text-destructive focus:text-destructive"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}

export function PageShell({
  user,
  children,
}: {
  user: User;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      <AppHeader user={user} />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
