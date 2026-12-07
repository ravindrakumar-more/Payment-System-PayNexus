'use client';

import { useMemo, useState } from 'react';
import { ErrorNote, methodTypeLabel } from '@/components/payments/shared';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { api } from '@/lib/api';
import { DAILY_LIMIT_MAX, DAILY_LIMIT_MIN } from '@/lib/config';
import { errorMessage } from '@/lib/errors';
import type { PaymentMethodRequest, PaymentMethodType } from '@/lib/types';
import { AlertCircle, CreditCard, Landmark, Loader2, Plus } from 'lucide-react';

const BANKS = ['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank', 'Kotak Mahindra', 'Punjab National Bank'];

function luhnValid(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let n = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

export function NewRequestDialog({
  userVerified,
  existing,
  onCreated,
}: {
  userVerified: boolean;
  existing: PaymentMethodRequest[];
  onCreated: (r: PaymentMethodRequest) => void;
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<PaymentMethodType>('CREDIT_CARD');
  const [form, setForm] = useState({
    cardHolderName: '',
    cardNumber: '',
    expiryMonth: '',
    expiryYear: '',
    cvv: '',
    upiId: '',
    bankName: BANKS[0],
    dailyLimit: '50000',
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const alreadyPending = useMemo(
    () => existing.some((r) => r.status === 'PENDING' && r.type === type),
    [existing, type]
  );

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (type !== 'UPI' && !userVerified) {
      return setError('Email verification is required before requesting a card. Verify your email first.');
    }
    if (type === 'UPI') {
      if (!/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(form.upiId.trim())) return setError('Enter a valid UPI ID, e.g. name@bank.');
    } else {
      const digits = form.cardNumber.replace(/\s/g, '');
      if (!/^\d{16}$/.test(digits) || !luhnValid(digits)) {
        return setError('Card number must be 16 digits and pass the Luhn check (try 4242 4242 4242 4242).');
      }
      if (form.cardHolderName.trim().length < 3) return setError('Enter the card holder name.');
      const mm = Number(form.expiryMonth);
      if (!/^\d{2}$/.test(form.expiryMonth) || mm < 1 || mm > 12) return setError('Expiry month must be 01–12.');
      if (!/^\d{4}$/.test(form.expiryYear) || new Date(Number(form.expiryYear), mm, 1).getTime() <= Date.now()) {
        return setError('Card expiry must be in the future.');
      }
      if (!/^\d{3,4}$/.test(form.cvv)) return setError('CVV must be 3 or 4 digits.');
    }
    const limit = Number(form.dailyLimit);
    if (!Number.isFinite(limit) || limit < DAILY_LIMIT_MIN || limit > DAILY_LIMIT_MAX) {
      return setError(
        `Daily limit must be between ₹${DAILY_LIMIT_MIN.toLocaleString('en-IN')} and ₹${DAILY_LIMIT_MAX.toLocaleString('en-IN')}.`
      );
    }

    setBusy(true);
    try {
      const isCard = type !== 'UPI';
      const created = await api.createRequest({
        type,
        cardHolderName: isCard ? form.cardHolderName.trim() : undefined,
        cardNumber: isCard ? form.cardNumber.replace(/\s/g, '') : undefined,
        expiryMonth: isCard ? form.expiryMonth : undefined,
        expiryYear: isCard ? form.expiryYear : undefined,
        cvv: isCard ? form.cvv : undefined,
        upiId: isCard ? undefined : form.upiId.trim(),
        bankName: form.bankName,
        dailyLimit: limit,
      });
      onCreated(created);
      setOpen(false);
      setForm((f) => ({ ...f, cardNumber: '', cvv: '', upiId: '' }));
    } catch (err) {
      setError(errorMessage(err, 'Could not submit request.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="w-fit gap-2">
          <Plus className="h-4 w-4" /> Request payment method
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Request a payment method</DialogTitle>
          <DialogDescription>
            An admin reviews every request. Once approved, the method becomes payable at any merchant — and your
            first approval credits your wallet with ₹50,000.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {(['CREDIT_CARD', 'DEBIT_CARD', 'UPI'] as PaymentMethodType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`flex flex-col items-center gap-1.5 rounded-lg border px-3 py-3 text-xs font-medium transition ${
                  type === t
                    ? 'border-primary bg-primary/5 text-primary ring-1 ring-primary'
                    : 'border-border text-muted-foreground hover:bg-secondary'
                }`}
              >
                {t === 'UPI' ? <Landmark className="h-5 w-5" /> : <CreditCard className="h-5 w-5" />}
                {methodTypeLabel(t)}
              </button>
            ))}
          </div>

          {type !== 'UPI' && !userVerified && (
            <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Card requests need a verified email. Please verify your email first.
            </p>
          )}

          {type === 'UPI' ? (
            <div className="space-y-1.5">
              <Label htmlFor="upiId">UPI ID</Label>
              <Input id="upiId" placeholder="yourname@bank" value={form.upiId} onChange={set('upiId')} />
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="cardHolderName">Card holder name</Label>
                <Input id="cardHolderName" placeholder="Name on card" value={form.cardHolderName} onChange={set('cardHolderName')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cardNumber">Card number</Label>
                <Input
                  id="cardNumber"
                  inputMode="numeric"
                  placeholder="4242 4242 4242 4242"
                  value={form.cardNumber}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      cardNumber: e.target.value
                        .replace(/\D/g, '')
                        .slice(0, 16)
                        .replace(/(.{4})/g, '$1 ')
                        .trim(),
                    }))
                  }
                />
                <p className="text-[11px] text-muted-foreground">
                  Must pass the Luhn check — test number: 4242 4242 4242 4242. Only the last 4 digits are ever shown again.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="expiryMonth">Exp. month</Label>
                  <Input id="expiryMonth" placeholder="09" maxLength={2} value={form.expiryMonth} onChange={(e) => setForm((f) => ({ ...f, expiryMonth: e.target.value.replace(/\D/g, '') }))} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="expiryYear">Exp. year</Label>
                  <Input id="expiryYear" placeholder="2029" maxLength={4} value={form.expiryYear} onChange={(e) => setForm((f) => ({ ...f, expiryYear: e.target.value.replace(/\D/g, '') }))} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cvv">CVV</Label>
                  <Input id="cvv" type="password" placeholder="•••" maxLength={4} value={form.cvv} onChange={(e) => setForm((f) => ({ ...f, cvv: e.target.value.replace(/\D/g, '') }))} />
                </div>
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Bank</Label>
              <Select value={form.bankName} onValueChange={(v) => setForm((f) => ({ ...f, bankName: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {BANKS.map((b) => (
                    <SelectItem key={b} value={b}>{b}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dailyLimit">Daily limit (₹)</Label>
              <Input id="dailyLimit" inputMode="numeric" value={form.dailyLimit} onChange={(e) => setForm((f) => ({ ...f, dailyLimit: e.target.value.replace(/\D/g, '') }))} />
            </div>
          </div>

          {alreadyPending && (
            <p className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <AlertCircle className="h-3.5 w-3.5" /> You already have a pending {methodTypeLabel(type)} request.
            </p>
          )}
          <ErrorNote message={error} />

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy || alreadyPending} className="gap-2">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Submit request
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
