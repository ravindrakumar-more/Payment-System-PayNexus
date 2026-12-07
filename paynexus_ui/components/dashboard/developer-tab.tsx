'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CopyButton,
  EmptyState,
  ErrorNote,
  SecretRow,
  StatusBadge,
  fmtDate,
  fmtDateTime,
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
import { api } from '@/lib/api';
import { PAYMENT_API_BASE } from '@/lib/config';
import { errorMessage } from '@/lib/errors';
import type { Merchant, MerchantKeys } from '@/lib/types';
import { AlertTriangle, BookOpen, Code2, KeyRound, Loader2, MailWarning, Pencil, Plus } from 'lucide-react';

const GATEWAY_DOC_PATH = 'docs/api/PAYMENT_GATEWAY_API.md';

function isHttpUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function DeveloperTab({ userVerified }: { userVerified: boolean }) {
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [editing, setEditing] = useState<Merchant | null>(null);
  const [keys, setKeys] = useState<{ merchant: Merchant; keys: MerchantKeys } | null>(null);
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setMerchants(await api.getMyMerchants());
    } catch (err) {
      setError(errorMessage(err, 'Could not load your merchant accounts.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function generate(m: Merchant) {
    if (m.apiKey && !window.confirm('Rotating keys immediately invalidates the current secret and webhook secret. Continue?')) {
      return;
    }
    setGeneratingId(m.id);
    setError(null);
    try {
      const k = await api.generateMerchantKeys(m.id);
      setKeys({ merchant: m, keys: k });
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Could not generate keys.'));
    } finally {
      setGeneratingId(null);
    }
  }

  const sampleKey = merchants.find((m) => m.status === 'ACTIVE' && m.apiKey)?.apiKey ?? 'pk_test_shopkart';
  const curl = `curl -s -X POST ${PAYMENT_API_BASE}/checkout/sessions \\
  -H 'X-API-KEY: ${sampleKey}' -H 'X-API-SECRET: <your apiSecret>' \\
  -H 'Content-Type: application/json' -H "Idempotency-Key: $(uuidgen)" \\
  -d '{"amount":2499,"orderId":"ORD-1001","description":"Headphones"}'
# -> redirect the customer to the returned checkoutUrl`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Accept payments with the PayNexus Gateway</h2>
          <p className="text-sm text-muted-foreground">
            Apply for API access, get approved by an admin, then generate your API keys.
          </p>
        </div>
        <Button className="gap-2" onClick={() => setApplyOpen(true)} disabled={!userVerified}>
          <Plus className="h-4 w-4" /> Apply for API access
        </Button>
      </div>

      {!userVerified && (
        <p className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <MailWarning className="h-4 w-4" /> Verify your email before applying for API access.
        </p>
      )}
      <ErrorNote message={error} />

      {loading && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
      {!loading && merchants.length === 0 && (
        <EmptyState
          title="No merchant applications yet"
          body="Apply with your business name, website and callback URL. Once approved you can generate API keys."
        />
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {merchants.map((m) => (
          <Card key={m.id}>
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
              <div className="min-w-0">
                <CardTitle className="text-base">{m.name}</CardTitle>
                <CardDescription className="truncate">
                  {m.id} · applied {fmtDate(m.createdAt)}
                </CardDescription>
              </div>
              <StatusBadge status={m.status} />
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-1.5 text-xs">
                <dt className="text-muted-foreground">Website</dt>
                <dd className="break-all">{m.website}</dd>
                <dt className="text-muted-foreground">Callback URL</dt>
                <dd className="break-all font-mono">{m.callbackUrl}</dd>
                <dt className="text-muted-foreground">Webhook URL</dt>
                <dd className="break-all font-mono">{m.webhookUrl ?? '—'}</dd>
                {m.status === 'ACTIVE' && (
                  <>
                    <dt className="text-muted-foreground">API key</dt>
                    <dd className="flex items-center gap-2">
                      {m.apiKey ? (
                        <>
                          <code className="break-all font-mono">{m.apiKey}</code>
                          <CopyButton value={m.apiKey} />
                        </>
                      ) : (
                        <span className="text-muted-foreground">Not generated yet</span>
                      )}
                    </dd>
                    {m.keysGeneratedAt && (
                      <>
                        <dt className="text-muted-foreground">Keys generated</dt>
                        <dd>{fmtDateTime(m.keysGeneratedAt)}</dd>
                      </>
                    )}
                  </>
                )}
              </dl>
              {m.adminNote && (
                <p className="rounded-lg bg-secondary px-3 py-2 text-xs">
                  <span className="font-medium">Admin note:</span> {m.adminNote}
                </p>
              )}
              {m.status === 'PENDING' && (
                <p className="text-xs text-muted-foreground">An admin will review your application. You&apos;ll get an email.</p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                {m.status === 'ACTIVE' && (
                  <Button size="sm" className="gap-1.5" onClick={() => generate(m)} disabled={generatingId === m.id}>
                    {generatingId === m.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                    {m.apiKey ? 'Rotate keys' : 'Generate keys'}
                  </Button>
                )}
                {(m.status === 'ACTIVE' || m.status === 'PENDING') && (
                  <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setEditing(m)}>
                    <Pencil className="h-4 w-4" /> Edit URLs
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Code2 className="h-4 w-4 text-primary" /> Integration quick start
          </CardTitle>
          <CardDescription>
            Create a checkout session on your server, redirect the customer to <code>checkoutUrl</code>, then verify
            the signed redirect on your <code>callbackUrl</code>. Never send <code>X-API-SECRET</code> from a browser.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="relative">
            <pre className="overflow-x-auto rounded-lg bg-slate-950 p-4 text-xs leading-relaxed text-slate-100">
              <code>{curl}</code>
            </pre>
            <div className="absolute right-2 top-2">
              <CopyButton value={curl} />
            </div>
          </div>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <BookOpen className="h-3.5 w-3.5" />
            Full reference (signatures, webhooks, refunds): <code className="font-mono">{GATEWAY_DOC_PATH}</code> in
            the PayNexus repository. Try the flow end-to-end with the{' '}
            <Link href="/checkout" className="font-medium text-primary hover:underline">
              ShopKart demo store
            </Link>
            .
          </p>
        </CardContent>
      </Card>

      <ApplyDialog
        open={applyOpen}
        onOpenChange={setApplyOpen}
        onCreated={() => {
          setApplyOpen(false);
          void load();
        }}
      />
      {editing && (
        <EditUrlsDialog
          merchant={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      )}
      <Dialog open={!!keys} onOpenChange={(o) => !o && setKeys(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-primary" /> API keys for {keys?.merchant.name}
            </DialogTitle>
            <DialogDescription>Store these in your server&apos;s secret manager now.</DialogDescription>
          </DialogHeader>
          <p className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            The API secret and webhook secret are shown <b>only once</b>. If you lose them, rotate the keys — the old
            ones stop working immediately.
          </p>
          {keys && (
            <div className="space-y-3">
              <SecretRow label="API key (X-API-KEY)" value={keys.keys.apiKey} />
              <SecretRow label="API secret (X-API-SECRET)" value={keys.keys.apiSecret} />
              <SecretRow label="Webhook secret (signatures)" value={keys.keys.webhookSecret} />
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setKeys(null)}>I&apos;ve saved them</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ApplyDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({ name: '', website: '', callbackUrl: '', webhookUrl: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (form.name.trim().length < 2) return setError('Enter your business name.');
    if (!isHttpUrl(form.website.trim())) return setError('Website must be an absolute http(s) URL.');
    if (!isHttpUrl(form.callbackUrl.trim())) return setError('Callback URL must be an absolute http(s) URL.');
    if (form.webhookUrl.trim() && !isHttpUrl(form.webhookUrl.trim())) {
      return setError('Webhook URL must be an absolute http(s) URL.');
    }
    setBusy(true);
    try {
      await api.createMerchant({
        name: form.name.trim(),
        website: form.website.trim(),
        callbackUrl: form.callbackUrl.trim(),
        webhookUrl: form.webhookUrl.trim() || undefined,
      });
      setForm({ name: '', website: '', callbackUrl: '', webhookUrl: '' });
      onCreated();
    } catch (err) {
      setError(errorMessage(err, 'Could not submit the application.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Apply for API access</DialogTitle>
          <DialogDescription>An admin reviews every application before keys can be generated.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="mName">Business name</Label>
            <Input id="mName" placeholder="Acme Store" value={form.name} onChange={set('name')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mWebsite">Website</Label>
            <Input id="mWebsite" placeholder="https://shop.example.com" value={form.website} onChange={set('website')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mCallback">Callback URL</Label>
            <Input
              id="mCallback"
              placeholder="https://shop.example.com/payments/paynexus/callback"
              value={form.callbackUrl}
              onChange={set('callbackUrl')}
            />
            <p className="text-[11px] text-muted-foreground">Customers are redirected here after paying.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mWebhook">Webhook URL (optional)</Label>
            <Input
              id="mWebhook"
              placeholder="https://shop.example.com/payments/paynexus/webhook"
              value={form.webhookUrl}
              onChange={set('webhookUrl')}
            />
          </div>
          <ErrorNote message={error} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy} className="gap-2">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Submit application
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditUrlsDialog({
  merchant,
  onClose,
  onSaved,
}: {
  merchant: Merchant;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [callbackUrl, setCallbackUrl] = useState(merchant.callbackUrl);
  const [webhookUrl, setWebhookUrl] = useState(merchant.webhookUrl ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isHttpUrl(callbackUrl.trim())) return setError('Callback URL must be an absolute http(s) URL.');
    if (webhookUrl.trim() && !isHttpUrl(webhookUrl.trim())) return setError('Webhook URL must be an absolute http(s) URL.');
    setBusy(true);
    try {
      await api.updateMerchant(merchant.id, {
        callbackUrl: callbackUrl.trim(),
        ...(webhookUrl.trim() ? { webhookUrl: webhookUrl.trim() } : {}),
      });
      onSaved();
    } catch (err) {
      setError(errorMessage(err, 'Could not save.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit URLs — {merchant.name}</DialogTitle>
          <DialogDescription>Checkout sessions may only override the callback with a URL on the same host.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="eCallback">Callback URL</Label>
            <Input id="eCallback" value={callbackUrl} onChange={(e) => setCallbackUrl(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="eWebhook">Webhook URL</Label>
            <Input id="eWebhook" value={webhookUrl} onChange={(e) => setWebhookUrl(e.target.value)} placeholder="Optional" />
          </div>
          <ErrorNote message={error} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy} className="gap-2">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
