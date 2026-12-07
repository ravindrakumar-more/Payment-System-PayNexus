'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApproveRejectButtons, type PendingDecision } from '@/components/admin/decision-dialog';
import {
  CopyButton,
  EmptyState,
  ErrorNote,
  StatusBadge,
  TypeIcon,
  fmtDate,
  fmtDateTime,
  fmtMoney,
  methodTypeLabel,
  requestMethodLabel,
} from '@/components/payments/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { api, DUMMY_MODE } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { AdminInvite, FundRequest, Merchant, PaymentMethodRequest, Transaction, User } from '@/lib/types';
import { Ban, CheckCircle2, Loader2, MailPlus, RotateCcw, Sparkles, UserCheck, UserX } from 'lucide-react';

type Ask = (p: PendingDecision) => void;

function AllCaughtUp({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card/60 px-6 py-10 text-center">
      <CheckCircle2 className="mx-auto h-9 w-9 text-success" />
      <p className="mt-2 font-semibold">All caught up</p>
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="pt-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">{children}</h3>;
}

/* ------------------------------------------------------------------ */
/* Payment-method requests                                              */
/* ------------------------------------------------------------------ */

export function PaymentRequestsPanel({
  requests,
  ask,
  onChanged,
}: {
  requests: PaymentMethodRequest[];
  ask: Ask;
  onChanged: () => Promise<void>;
}) {
  const pending = requests.filter((r) => r.status === 'PENDING');
  const decided = requests.filter((r) => r.status !== 'PENDING');

  const decide = (r: PaymentMethodRequest, decision: 'APPROVED' | 'REJECTED') =>
    ask({
      title: decision === 'APPROVED' ? 'Approve request' : 'Reject request',
      description: `${r.userName} · ${methodTypeLabel(r.type)} · ${requestMethodLabel(r)}`,
      tone: decision === 'APPROVED' ? 'approve' : 'reject',
      confirmLabel: decision === 'APPROVED' ? 'Confirm approval' : 'Confirm rejection',
      noteRequired: decision === 'REJECTED',
      notePlaceholder: decision === 'APPROVED' ? 'e.g. Approved after KYC check' : 'e.g. Income documents not verifiable',
      onConfirm: async (note) => {
        await api.decideRequest(r.id, decision, note);
        await onChanged();
      },
    });

  return (
    <div className="space-y-4">
      <SectionTitle>Pending ({pending.length})</SectionTitle>
      {pending.length === 0 && <AllCaughtUp text="No payment-method requests are waiting for review." />}
      {pending.map((r) => (
        <RequestRow key={r.id} req={r}>
          <ApproveRejectButtons onApprove={() => decide(r, 'APPROVED')} onReject={() => decide(r, 'REJECTED')} />
        </RequestRow>
      ))}
      <SectionTitle>Decision history</SectionTitle>
      {decided.length === 0 && <EmptyState title="No decisions made yet." />}
      {decided.map((r) => (
        <RequestRow key={r.id} req={r}>
          <div className="flex items-center gap-3">
            <StatusBadge status={r.status} label={r.autoApproved ? 'Auto-approved' : undefined} />
            {r.decidedAt && <span className="hidden text-xs text-muted-foreground sm:block">{fmtDateTime(r.decidedAt)}</span>}
          </div>
        </RequestRow>
      ))}
    </div>
  );
}

function RequestRow({ req, children }: { req: PaymentMethodRequest; children: React.ReactNode }) {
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
              {methodTypeLabel(req.type)} · <span className="font-mono">{requestMethodLabel(req)}</span>
              {req.cardHolderName ? ` · ${req.cardHolderName}` : ''} · Limit {fmtMoney(req.dailyLimit)} ·{' '}
              {fmtDateTime(req.requestedAt)}
            </p>
            {req.adminNote && (
              <p className="mt-1 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">Note:</span> {req.adminNote}
                {req.decidedBy ? ` — ${req.decidedBy}` : ''}
              </p>
            )}
          </div>
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Fund requests                                                        */
/* ------------------------------------------------------------------ */

export function FundRequestsPanel({
  funds,
  ask,
  onChanged,
}: {
  funds: FundRequest[];
  ask: Ask;
  onChanged: () => Promise<void>;
}) {
  const pending = funds.filter((f) => f.status === 'PENDING');
  const decided = funds.filter((f) => f.status !== 'PENDING');

  const decide = (f: FundRequest, decision: 'APPROVED' | 'REJECTED') =>
    ask({
      title: decision === 'APPROVED' ? 'Approve fund request' : 'Reject fund request',
      description: `${f.userName} · ${fmtMoney(f.amount)} · “${f.reason}”`,
      tone: decision === 'APPROVED' ? 'approve' : 'reject',
      confirmLabel: decision === 'APPROVED' ? 'Credit wallet' : 'Confirm rejection',
      noteRequired: decision === 'REJECTED',
      notePlaceholder: decision === 'APPROVED' ? 'Optional note' : 'e.g. Please use your existing balance first',
      onConfirm: async (note) => {
        await api.decideFundRequest(f.id, decision, note);
        await onChanged();
      },
    });

  const row = (f: FundRequest, actions: React.ReactNode) => (
    <Card key={f.id}>
      <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
        <div>
          <p className="font-semibold">
            {fmtMoney(f.amount)} <span className="font-normal text-muted-foreground">· {f.userName} · {f.userEmail}</span>
          </p>
          <p className="text-xs text-muted-foreground">
            “{f.reason}” · requested {fmtDateTime(f.requestedAt)}
          </p>
          {f.status === 'PENDING' && f.autoApproveAt && (
            <p className="mt-1 flex items-center gap-1 text-xs text-amber-800">
              <Sparkles className="h-3 w-3" /> Auto-approves at {fmtDateTime(f.autoApproveAt)}
            </p>
          )}
          {f.status !== 'PENDING' && (
            <p className="mt-1 text-xs text-muted-foreground">
              {f.decidedBy ?? '—'}
              {f.decidedAt ? ` · ${fmtDateTime(f.decidedAt)}` : ''}
              {f.adminNote ? ` · ${f.adminNote}` : ''}
            </p>
          )}
        </div>
        {actions}
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-4">
      <SectionTitle>Pending ({pending.length})</SectionTitle>
      {pending.length === 0 && <AllCaughtUp text="No fund requests are waiting for review." />}
      {pending.map((f) =>
        row(f, <ApproveRejectButtons onApprove={() => decide(f, 'APPROVED')} onReject={() => decide(f, 'REJECTED')} />)
      )}
      <SectionTitle>History</SectionTitle>
      {decided.length === 0 && <EmptyState title="No decided fund requests yet." />}
      {decided.map((f) => row(f, <StatusBadge status={f.status} label={f.autoApproved ? 'Auto-approved' : undefined} />))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Merchants                                                            */
/* ------------------------------------------------------------------ */

export function MerchantsPanel({
  merchants,
  ask,
  onChanged,
}: {
  merchants: Merchant[];
  ask: Ask;
  onChanged: () => Promise<void>;
}) {
  const decide = (m: Merchant, decision: 'APPROVED' | 'REJECTED' | 'SUSPENDED') =>
    ask({
      title:
        decision === 'APPROVED'
          ? m.status === 'SUSPENDED'
            ? 'Reactivate merchant'
            : 'Approve merchant'
          : decision === 'REJECTED'
            ? 'Reject merchant'
            : 'Suspend merchant',
      description: `${m.name} · ${m.ownerName} (${m.ownerEmail})`,
      tone: decision === 'APPROVED' ? 'approve' : decision === 'REJECTED' ? 'reject' : 'suspend',
      confirmLabel: decision === 'APPROVED' ? 'Activate' : decision === 'REJECTED' ? 'Reject' : 'Suspend',
      noteRequired: decision === 'REJECTED',
      notePlaceholder: decision === 'SUSPENDED' ? 'e.g. Chargeback investigation' : undefined,
      onConfirm: async (note) => {
        await api.decideMerchant(m.id, decision, note);
        await onChanged();
      },
    });

  if (merchants.length === 0) return <EmptyState title="No merchant applications yet." />;

  return (
    <div className="space-y-3">
      {merchants.map((m) => (
        <Card key={m.id}>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="min-w-0">
              <p className="font-semibold">
                {m.name} <span className="font-normal text-muted-foreground">· {m.id}</span>
              </p>
              <p className="text-xs text-muted-foreground">
                {m.ownerName} · {m.ownerEmail} · applied {fmtDate(m.createdAt)}
              </p>
              <p className="break-all text-xs text-muted-foreground">
                {m.website} · callback <span className="font-mono">{m.callbackUrl}</span>
              </p>
              {m.apiKey && <p className="text-xs text-muted-foreground">API key <span className="font-mono">{m.apiKey}</span></p>}
              {m.adminNote && <p className="text-xs text-muted-foreground">Note: {m.adminNote}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={m.status} />
              {m.status === 'PENDING' && (
                <ApproveRejectButtons onApprove={() => decide(m, 'APPROVED')} onReject={() => decide(m, 'REJECTED')} />
              )}
              {m.status === 'ACTIVE' && (
                <Button
                  size="sm"
                  variant="outline"
                  className="border-destructive/40 text-destructive hover:bg-destructive/10"
                  onClick={() => decide(m, 'SUSPENDED')}
                >
                  <Ban className="mr-1.5 h-4 w-4" /> Suspend
                </Button>
              )}
              {m.status === 'SUSPENDED' && (
                <Button size="sm" className="bg-success hover:bg-success/90" onClick={() => decide(m, 'APPROVED')}>
                  <RotateCcw className="mr-1.5 h-4 w-4" /> Reactivate
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Transactions & users (read-only)                                     */
/* ------------------------------------------------------------------ */

function useLoader<T>(fn: () => Promise<T>, initial: T) {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    setError(null);
    try {
      setData(await fn());
    } catch (err) {
      setError(errorMessage(err, 'Could not load data.'));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, loading, error, reload };
}

export function TransactionsPanel() {
  const { data, loading, error } = useLoader<Transaction[]>(() => api.getAllTransactions(), []);
  if (loading) return <Loader2 className="h-5 w-5 animate-spin text-primary" />;
  return (
    <div className="space-y-3">
      <ErrorNote message={error} />
      {data.length === 0 ? (
        <EmptyState title="No payments yet." />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Payment</TableHead>
                <TableHead>Merchant / order</TableHead>
                <TableHead>Method</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="font-mono text-xs">{t.paymentId}</TableCell>
                  <TableCell>
                    <p className="text-sm font-medium">{t.merchantName}</p>
                    <p className="text-xs text-muted-foreground">{t.orderId}</p>
                  </TableCell>
                  <TableCell className="text-xs">{t.instrumentLabel}</TableCell>
                  <TableCell className="text-right font-semibold">{fmtMoney(t.amount, t.currency)}</TableCell>
                  <TableCell>
                    <StatusBadge status={t.status} />
                    {t.failureReason && <p className="mt-1 text-[11px] text-destructive">{t.failureReason}</p>}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{fmtDateTime(t.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}

export function UsersPanel() {
  const { data, loading, error } = useLoader<User[]>(() => api.getAllUsers(), []);
  if (loading) return <Loader2 className="h-5 w-5 animate-spin text-primary" />;
  return (
    <div className="space-y-3">
      <ErrorNote message={error} />
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Verified</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Joined</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-medium">{u.fullName}</TableCell>
                <TableCell className="text-xs">{u.email}</TableCell>
                <TableCell className="text-xs">{u.phone}</TableCell>
                <TableCell className="text-xs font-semibold">{u.role}</TableCell>
                <TableCell>
                  <StatusBadge status={u.emailVerified ? 'APPROVED' : 'PENDING'} label={u.emailVerified ? 'Verified' : 'Unverified'} />
                </TableCell>
                <TableCell>
                  <StatusBadge status={u.active ? 'ACTIVE' : 'INACTIVE'} />
                </TableCell>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{fmtDate(u.createdAt)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Admins & invites                                                     */
/* ------------------------------------------------------------------ */

export function AdminsPanel({ me }: { me: User }) {
  const admins = useLoader<User[]>(() => api.getAdmins(), []);
  const invites = useLoader<AdminInvite[]>(() => api.getInvites(), []);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      await fn();
    } catch (err) {
      setError(errorMessage(err, 'Action failed.'));
    } finally {
      setBusy(null);
    }
  }

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Enter a valid email address.');
    await run('invite', async () => {
      const created = await api.createInvite(email.trim());
      setEmail('');
      setNotice(
        DUMMY_MODE
          ? `Invite created for ${created.email}. Dummy mode sends no email — use the accept link below.`
          : `Invite emailed to ${created.email}. The link is valid for 72 hours.`
      );
      await invites.reload();
    });
  }

  const acceptLink = (token: string) =>
    `${typeof window !== 'undefined' ? window.location.origin : ''}/admin/accept-invite?token=${encodeURIComponent(token)}`;

  return (
    <div className="space-y-6">
      <ErrorNote message={error ?? admins.error ?? invites.error} />
      {notice && <p className="rounded-lg bg-success/10 px-3 py-2 text-sm text-success">{notice}</p>}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Administrators</CardTitle>
          <CardDescription>
            Deactivated admins cannot sign in. You can&apos;t deactivate yourself or the last active admin.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {admins.loading && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
          {admins.data.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-4 py-3">
              <div>
                <p className="font-medium">
                  {a.fullName} {a.id === me.id && <span className="text-xs text-muted-foreground">(you)</span>}
                </p>
                <p className="text-xs text-muted-foreground">
                  {a.email} · since {fmtDate(a.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={a.active ? 'ACTIVE' : 'INACTIVE'} />
                {a.id !== me.id &&
                  (a.active ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10"
                      disabled={busy === a.id}
                      onClick={() =>
                        run(a.id, async () => {
                          await api.deactivateAdmin(a.id);
                          await admins.reload();
                        })
                      }
                    >
                      <UserX className="h-4 w-4" /> Deactivate
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      disabled={busy === a.id}
                      onClick={() =>
                        run(a.id, async () => {
                          await api.activateAdmin(a.id);
                          await admins.reload();
                        })
                      }
                    >
                      <UserCheck className="h-4 w-4" /> Activate
                    </Button>
                  ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Invite an admin</CardTitle>
          <CardDescription>
            They get an email with a link to <code>/admin/accept-invite</code> (valid 72h) and set up their own password.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={invite} className="flex flex-wrap gap-2">
            <Input
              type="email"
              placeholder="new.admin@paynexus.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="max-w-sm"
            />
            <Button type="submit" className="gap-2" disabled={busy === 'invite'}>
              {busy === 'invite' ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailPlus className="h-4 w-4" />} Send
              invite
            </Button>
          </form>

          {invites.data.length === 0 && !invites.loading && <EmptyState title="No invites yet." />}
          <div className="space-y-2">
            {invites.data.map((inv) => (
              <div key={inv.id} className="rounded-lg border border-border px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{inv.email}</p>
                    <p className="text-xs text-muted-foreground">
                      Invited by {inv.invitedBy} · {fmtDateTime(inv.createdAt)} · expires {fmtDateTime(inv.expiresAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={inv.status} />
                    {inv.status === 'PENDING' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy === inv.id}
                        onClick={() =>
                          run(inv.id, async () => {
                            await api.revokeInvite(inv.id);
                            await invites.reload();
                          })
                        }
                      >
                        Revoke
                      </Button>
                    )}
                  </div>
                </div>
                {DUMMY_MODE && inv.status === 'PENDING' && inv.token && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md bg-accent/10 px-3 py-2 text-xs">
                    <span className="font-semibold text-accent">Dummy mode — accept link:</span>
                    <a
                      href={acceptLink(inv.token)}
                      className="break-all font-mono text-primary hover:underline"
                      target="_blank"
                      rel="noreferrer"
                    >
                      /admin/accept-invite?token={inv.token}
                    </a>
                    <CopyButton value={acceptLink(inv.token)} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
