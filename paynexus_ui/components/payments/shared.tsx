'use client';

import type { PaymentMethodRequest, PaymentMethodType, RequestStatus, Transaction } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { CreditCard, Wallet, Landmark, CheckCircle2, XCircle, Clock, Loader2 } from 'lucide-react';

export function TypeIcon({ type, className = 'h-5 w-5' }: { type: PaymentMethodType; className?: string }) {
  if (type === 'UPI') return <Landmark className={className} />;
  if (type === 'DEBIT_CARD') return <Wallet className={className} />;
  return <CreditCard className={className} />;
}

export function StatusBadge({ status }: { status: RequestStatus | Transaction['status'] }) {
  const map: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
    PENDING: { label: 'Pending approval', cls: 'bg-amber-100 text-amber-800 border-amber-200', icon: <Clock className="h-3 w-3" /> },
    PROCESSING: { label: 'Processing', cls: 'bg-blue-100 text-blue-800 border-blue-200', icon: <Loader2 className="h-3 w-3 animate-spin" /> },
    CREATED: { label: 'Created', cls: 'bg-blue-100 text-blue-800 border-blue-200', icon: <Clock className="h-3 w-3" /> },
    APPROVED: { label: 'Approved', cls: 'bg-success/10 text-success border-success/30', icon: <CheckCircle2 className="h-3 w-3" /> },
    SUCCESS: { label: 'Success', cls: 'bg-success/10 text-success border-success/30', icon: <CheckCircle2 className="h-3 w-3" /> },
    REJECTED: { label: 'Rejected', cls: 'bg-destructive/10 text-destructive border-destructive/30', icon: <XCircle className="h-3 w-3" /> },
    FAILED: { label: 'Failed', cls: 'bg-destructive/10 text-destructive border-destructive/30', icon: <XCircle className="h-3 w-3" /> },
    REFUNDED: { label: 'Refunded', cls: 'bg-secondary text-secondary-foreground border-border', icon: <CheckCircle2 className="h-3 w-3" /> },
  };
  const it = map[status] ?? map.PENDING;
  return (
    <Badge variant="outline" className={`gap-1.5 border font-medium ${it.cls}`}>
      {it.icon} {it.label}
    </Badge>
  );
}

export const fmtMoney = (n: number, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2 }).format(n);

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
