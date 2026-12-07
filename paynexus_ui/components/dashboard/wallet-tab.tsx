'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  EmptyState,
  ErrorNote,
  StatusBadge,
  fmtDateTime,
  fmtMoney,
} from '@/components/payments/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api';
import { FUND_REQUEST_MAX, FUND_REQUEST_MIN, WALLET_INITIAL_CREDIT } from '@/lib/config';
import { errorMessage } from '@/lib/errors';
import type { FundRequest, LedgerEntry, Wallet } from '@/lib/types';
import { ArrowDownLeft, ArrowUpRight, HandCoins, Loader2, Sparkles } from 'lucide-react';

const REASON_LABEL: Record<LedgerEntry['reason'], string> = {
  INITIAL_CREDIT: 'Welcome credit',
  FUND_REQUEST: 'Fund request',
  PAYMENT: 'Payment',
  REFUND: 'Refund',
};

export function WalletTab({ wallet, onWalletChanged }: { wallet: Wallet | null; onWalletChanged: () => void }) {
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [funds, setFunds] = useState<FundRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [l, f] = await Promise.all([api.getLedger(), api.getMyFundRequests()]);
      setLedger(l);
      setFunds(f);
    } catch (err) {
      setError(errorMessage(err, 'Could not load wallet.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const hasPending = funds.some((f) => f.status === 'PENDING');
  const activated = wallet?.initialCreditGranted ?? false;

  return (
    <div className="space-y-6">
      <Card className="relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-primary to-accent" />
        <CardContent className="flex flex-wrap items-center justify-between gap-4 py-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Wallet balance</p>
            <p className="mt-1 text-3xl font-bold text-primary">{fmtMoney(wallet?.balance ?? 0)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {activated
                ? 'Every payment through PayNexus debits this wallet; refunds credit it back.'
                : `Your wallet activates with ${fmtMoney(WALLET_INITIAL_CREDIT)} when your first payment method is approved.`}
            </p>
          </div>
          <Button
            className="gap-2"
            disabled={!activated || hasPending}
            onClick={() => setDialogOpen(true)}
            title={hasPending ? 'You already have a pending fund request' : undefined}
          >
            <HandCoins className="h-4 w-4" /> Request funds
          </Button>
        </CardContent>
      </Card>

      <ErrorNote message={error} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Fund requests</CardTitle>
            <CardDescription>Admins review requests; pending ones are auto-approved after an hour.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
            {!loading && funds.length === 0 && <EmptyState title="No fund requests yet" />}
            {funds.map((f) => (
              <div key={f.id} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border px-4 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">{fmtMoney(f.amount)}</p>
                  <p className="text-xs text-muted-foreground">
                    {f.reason} · {fmtDateTime(f.requestedAt)}
                  </p>
                  {f.status === 'PENDING' && f.autoApproveAt && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-amber-800">
                      <Sparkles className="h-3 w-3" /> Auto-approves at {fmtDateTime(f.autoApproveAt)}
                    </p>
                  )}
                  {f.status !== 'PENDING' && f.decidedBy && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {f.status === 'APPROVED' ? 'Approved' : 'Rejected'} by {f.decidedBy}
                      {f.decidedAt ? ` · ${fmtDateTime(f.decidedAt)}` : ''}
                    </p>
                  )}
                  {f.adminNote && f.status === 'REJECTED' && (
                    <p className="mt-1 text-xs font-medium text-destructive">Reason: {f.adminNote}</p>
                  )}
                </div>
                <StatusBadge status={f.status} label={f.autoApproved ? 'Auto-approved' : undefined} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ledger</CardTitle>
            <CardDescription>Every credit and debit on your wallet, newest first.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {loading && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
            {!loading && ledger.length === 0 && <EmptyState title="No wallet activity yet" />}
            {ledger.map((e) => {
              const credit = e.type === 'CREDIT';
              return (
                <div key={e.id} className="flex items-center justify-between gap-3 border-b border-border/60 py-2 last:border-0">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        credit ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'
                      }`}
                    >
                      {credit ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{e.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {REASON_LABEL[e.reason]} · {fmtDateTime(e.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-semibold ${credit ? 'text-success' : 'text-destructive'}`}>
                      {credit ? '+' : '−'}
                      {fmtMoney(e.amount)}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Bal. {fmtMoney(e.balanceAfter)}</p>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <RequestFundsDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onCreated={() => {
          setDialogOpen(false);
          void load();
          onWalletChanged();
        }}
      />
    </div>
  );
}

function RequestFundsDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreated: () => void;
}) {
  const [amount, setAmount] = useState('5000');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const n = Number(amount);
    if (!Number.isFinite(n) || n < FUND_REQUEST_MIN || n > FUND_REQUEST_MAX) {
      return setError(`Amount must be between ₹${FUND_REQUEST_MIN} and ₹${FUND_REQUEST_MAX.toLocaleString('en-IN')}.`);
    }
    if (reason.trim().length < 3) return setError('Please give a short reason.');
    setBusy(true);
    try {
      await api.createFundRequest({ amount: n, reason: reason.trim() });
      setReason('');
      onCreated();
    } catch (err) {
      setError(errorMessage(err, 'Could not create the fund request.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Request funds</DialogTitle>
          <DialogDescription>
            An admin reviews the request. If nobody decides within an hour, it is approved automatically.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="fundAmount">Amount (₹)</Label>
            <Input
              id="fundAmount"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
            />
            <p className="text-[11px] text-muted-foreground">
              Between ₹{FUND_REQUEST_MIN} and ₹{FUND_REQUEST_MAX.toLocaleString('en-IN')}.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fundReason">Reason</Label>
            <Textarea
              id="fundReason"
              rows={3}
              placeholder="e.g. Testing a big-ticket order"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <ErrorNote message={error} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy} className="gap-2">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Submit request
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
