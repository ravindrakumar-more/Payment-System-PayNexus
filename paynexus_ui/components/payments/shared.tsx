'use client';

import { useState } from 'react';
import type { PaymentMethodRequest, PaymentMethodType } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { methodTypeLabel } from '@/lib/api';
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Landmark,
  Loader2,
  RotateCcw,
  Wallet,
  XCircle,
} from 'lucide-react';

export { methodTypeLabel };

export function TypeIcon({ type, className = 'h-5 w-5' }: { type: PaymentMethodType; className?: string }) {
  if (type === 'UPI') return <Landmark className={className} />;
  if (type === 'DEBIT_CARD') return <Wallet className={className} />;
  return <CreditCard className={className} />;
}

type BadgeStyle = { label: string; cls: string; icon: React.ReactNode };

const STATUS_STYLES: Record<string, BadgeStyle> = {
  PENDING: { label: 'Pending', cls: 'bg-amber-100 text-amber-800 border-amber-200', icon: <Clock className="h-3 w-3" /> },
  CREATED: { label: 'Awaiting payment', cls: 'bg-blue-100 text-blue-800 border-blue-200', icon: <Clock className="h-3 w-3" /> },
  APPROVED: { label: 'Approved', cls: 'bg-success/10 text-success border-success/30', icon: <CheckCircle2 className="h-3 w-3" /> },
  ACTIVE: { label: 'Active', cls: 'bg-success/10 text-success border-success/30', icon: <CheckCircle2 className="h-3 w-3" /> },
  ACCEPTED: { label: 'Accepted', cls: 'bg-success/10 text-success border-success/30', icon: <CheckCircle2 className="h-3 w-3" /> },
  SUCCESS: { label: 'Success', cls: 'bg-success/10 text-success border-success/30', icon: <CheckCircle2 className="h-3 w-3" /> },
  COMPLETED: { label: 'Completed', cls: 'bg-success/10 text-success border-success/30', icon: <CheckCircle2 className="h-3 w-3" /> },
  REJECTED: { label: 'Rejected', cls: 'bg-destructive/10 text-destructive border-destructive/30', icon: <XCircle className="h-3 w-3" /> },
  FAILED: { label: 'Failed', cls: 'bg-destructive/10 text-destructive border-destructive/30', icon: <XCircle className="h-3 w-3" /> },
  SUSPENDED: { label: 'Suspended', cls: 'bg-destructive/10 text-destructive border-destructive/30', icon: <Ban className="h-3 w-3" /> },
  INACTIVE: { label: 'Inactive', cls: 'bg-secondary text-muted-foreground border-border', icon: <Ban className="h-3 w-3" /> },
  REVOKED: { label: 'Revoked', cls: 'bg-secondary text-muted-foreground border-border', icon: <Ban className="h-3 w-3" /> },
  EXPIRED: { label: 'Expired', cls: 'bg-secondary text-muted-foreground border-border', icon: <Clock className="h-3 w-3" /> },
  CANCELLED: { label: 'Cancelled', cls: 'bg-secondary text-muted-foreground border-border', icon: <XCircle className="h-3 w-3" /> },
  REFUNDED: { label: 'Refunded', cls: 'bg-secondary text-secondary-foreground border-border', icon: <RotateCcw className="h-3 w-3" /> },
  PARTIALLY_REFUNDED: { label: 'Partially refunded', cls: 'bg-secondary text-secondary-foreground border-border', icon: <RotateCcw className="h-3 w-3" /> },
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const it = STATUS_STYLES[status] ?? { label: status, cls: 'bg-secondary text-secondary-foreground border-border', icon: null };
  return (
    <Badge variant="outline" className={`gap-1.5 whitespace-nowrap border font-medium ${it.cls}`}>
      {it.icon} {label ?? it.label}
    </Badge>
  );
}

/** "4532 **** **** 4242" -> "4532 •••• •••• 4242"; falls back to "•• 4242". */
export function maskedCard(r: Pick<PaymentMethodRequest, 'cardNumberMasked' | 'cardLast4'>): string {
  if (r.cardNumberMasked) return r.cardNumberMasked.replace(/\*/g, '•');
  return r.cardLast4 ? `•• ${r.cardLast4}` : '••••';
}

/** One-line description of the method in a request (UPI id or masked card). */
export function requestMethodLabel(r: PaymentMethodRequest): string {
  return r.type === 'UPI' ? r.upiId ?? '' : `${r.bankName ?? ''} · ${maskedCard(r)}`;
}

export const fmtMoney = (n: number, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2 }).format(n);

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

export function StatCard({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <Card className={accent ? 'border-accent/30 bg-accent/5' : ''}>
      <CardContent className="flex items-center gap-4 py-4">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${
            accent ? 'bg-accent text-white' : 'bg-primary/10 text-primary'
          }`}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="truncate text-xl font-bold">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export function EmptyState({ title, body }: { title: string; body?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card/60 px-6 py-10 text-center">
      <p className="font-semibold text-foreground">{title}</p>
      {body && <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>}
    </div>
  );
}

export function ErrorNote({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <p className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> <span>{message}</span>
    </p>
  );
}

export function FullPageSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

export function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable (e.g. insecure context) — ignore */
    }
  }
  return (
    <Button type="button" size="sm" variant="outline" className="h-7 gap-1.5 px-2 text-xs" onClick={copy}>
      {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? 'Copied' : label}
    </Button>
  );
}

/** Labelled monospace value with a copy button. */
export function SecretRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/60 px-3 py-2">
        <code className="flex-1 break-all font-mono text-xs">{value}</code>
        <CopyButton value={value} />
      </div>
    </div>
  );
}
