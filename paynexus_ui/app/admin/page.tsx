'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageShell } from '@/components/layout/app-shell';
import { StatusBadge, TypeIcon, fmtMoney, fmtDateTime, methodTypeLabel } from '@/components/payments/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api';
import { useSession } from '@/hooks/use-session';
import type { PaymentMethodRequest } from '@/lib/types';
import { CheckCircle2, Loader2, ShieldCheck, XCircle } from 'lucide-react';

export default function AdminPage() {
  const { user, loading } = useSession();
  const router = useRouter();
  const [requests, setRequests] = useState<PaymentMethodRequest[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [decideTarget, setDecideTarget] = useState<{ req: PaymentMethodRequest; decision: 'APPROVED' | 'REJECTED' } | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && (!user || user.role !== 'ADMIN')) router.replace('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (!user || user.role !== 'ADMIN') return;
    api.getAllRequests()
      .then((r) => setRequests(r.sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))))
      .finally(() => setDataLoading(false));
  }, [user]);

  if (loading || !user || user.role !== 'ADMIN') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const pending = requests.filter((r) => r.status === 'PENDING');
  const decided = requests.filter((r) => r.status !== 'PENDING');

  async function confirmDecision() {
    if (!decideTarget) return;
    if (decideTarget.decision === 'REJECTED' && note.trim().length < 5) {
      return setError('Please give the user a short reason for rejection (min 5 characters).');
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await api.decideRequest(
        decideTarget.req.id,
        decideTarget.decision,
        user!.fullName,
        note.trim() || undefined
      );
      setRequests((prev) => prev.map((r) => (r.id === updated.id ? { ...updated } : r)));
      setDecideTarget(null);
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Decision failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell user={user}>
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Admin console</h1>
            <p className="text-sm text-muted-foreground">Review and approve payment method requests.</p>
          </div>
        </div>

        <Tabs defaultValue="pending">
          <TabsList>
            <TabsTrigger value="pending">
              Pending ({pending.length})
            </TabsTrigger>
            <TabsTrigger value="history">Decision history</TabsTrigger>
          </TabsList>

          <TabsContent value="pending" className="mt-4 space-y-4">
            {!dataLoading && pending.length === 0 && (
              <div className="rounded-xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
                <p className="mt-2 font-semibold">All caught up</p>
                <p className="text-sm text-muted-foreground">No requests are waiting for review.</p>
              </div>
            )}
            {pending.map((r) => (
              <RequestRow key={r.id} req={r} onDecide={(d) => { setNote(''); setError(null); setDecideTarget({ req: r, decision: d }); }} />
            ))}
          </TabsContent>

          <TabsContent value="history" className="mt-4 space-y-4">
            {!dataLoading && decided.length === 0 && (
              <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
                No decisions made yet.
              </div>
            )}
            {decided.map((r) => (
              <RequestRow key={r.id} req={r} onDecide={() => {}} readonly />
            ))}
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={!!decideTarget} onOpenChange={(o) => !o && setDecideTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {decideTarget?.decision === 'APPROVED' ? (
                <CheckCircle2 className="h-5 w-5 text-success" />
              ) : (
                <XCircle className="h-5 w-5 text-destructive" />
              )}
              {decideTarget?.decision === 'APPROVED' ? 'Approve request' : 'Reject request'}
            </DialogTitle>
            <DialogDescription>
              {decideTarget && (
                <>
                  {decideTarget.req.userName} · {methodTypeLabel(decideTarget.req.type)} ·{' '}
                  {decideTarget.req.type === 'UPI'
                    ? decideTarget.req.upiId
                    : `•• ${(decideTarget.req.cardNumber ?? '').slice(-4)}`}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="note">
                {decideTarget?.decision === 'APPROVED' ? 'Note (optional)' : 'Rejection reason (required)'}
              </Label>
              <Textarea
                id="note"
                placeholder={
                  decideTarget?.decision === 'APPROVED'
                    ? 'e.g. Approved after KYC check'
                    : 'e.g. Income documents not verifiable'
                }
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
              />
              <p className="text-xs text-muted-foreground">
                This note is included in the approval/rejection email sent to the user.
              </p>
            </div>
            {error && (
              <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDecideTarget(null)}>Cancel</Button>
            <Button
              onClick={confirmDecision}
              disabled={busy}
              className={decideTarget?.decision === 'APPROVED' ? 'bg-success hover:bg-success/90' : 'bg-destructive hover:bg-destructive/90'}
            >
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirm {decideTarget?.decision === 'APPROVED' ? 'approval' : 'rejection'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}

function RequestRow({
  req,
  onDecide,
  readonly = false,
}: {
  req: PaymentMethodRequest;
  onDecide: (d: 'APPROVED' | 'REJECTED') => void;
  readonly?: boolean;
}) {
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
        <div className="flex items-center gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <TypeIcon type={req.type} />
          </div>
          <div>
            <p className="font-semibold">
              {req.userName} <span className="font-normal text-muted-foreground">· {req.userEmail}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {methodTypeLabel(req.type)} ·{' '}
              {req.type === 'UPI' ? req.upiId : `${req.bankName} •• ${(req.cardNumber ?? '').slice(-4)}`} ·
              Limit {fmtMoney(req.dailyLimit)} · {fmtDateTime(req.requestedAt)}
            </p>
            {req.adminNote && (
              <p className="mt-1 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">Note:</span> {req.adminNote}
              </p>
            )}
          </div>
        </div>
        {readonly ? (
          <div className="flex items-center gap-3">
            <StatusBadge status={req.status} />
            {req.decidedAt && (
              <span className="hidden text-xs text-muted-foreground sm:block">{fmtDateTime(req.decidedAt)}</span>
            )}
          </div>
        ) : (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/10" onClick={() => onDecide('REJECTED')}>
              <XCircle className="mr-1.5 h-4 w-4" /> Reject
            </Button>
            <Button size="sm" className="bg-success hover:bg-success/90" onClick={() => onDecide('APPROVED')}>
              <CheckCircle2 className="mr-1.5 h-4 w-4" /> Approve
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
