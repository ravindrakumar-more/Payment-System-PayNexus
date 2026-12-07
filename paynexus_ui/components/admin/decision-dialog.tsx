'use client';

import { useEffect, useState } from 'react';
import { ErrorNote } from '@/components/payments/shared';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/errors';
import { Ban, CheckCircle2, Loader2, XCircle } from 'lucide-react';

export type DecisionTone = 'approve' | 'reject' | 'suspend';

export interface PendingDecision {
  title: string;
  description: React.ReactNode;
  tone: DecisionTone;
  confirmLabel: string;
  noteRequired: boolean;
  notePlaceholder?: string;
  onConfirm: (note: string | undefined) => Promise<void>;
}

/** Approve / reject / suspend confirmation with an admin note (required for rejections). */
export function DecisionDialog({ pending, onClose }: { pending: PendingDecision | null; onClose: () => void }) {
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setNote('');
    setError(null);
  }, [pending]);

  async function confirm() {
    if (!pending) return;
    const trimmed = note.trim();
    if (pending.noteRequired && trimmed.length < 3) {
      return setError('Please give a short reason (it is included in the email to the user).');
    }
    setBusy(true);
    setError(null);
    try {
      await pending.onConfirm(trimmed || undefined);
      onClose();
    } catch (err) {
      setError(errorMessage(err, 'Decision failed.'));
    } finally {
      setBusy(false);
    }
  }

  const tone = pending?.tone ?? 'approve';
  const icon =
    tone === 'approve' ? (
      <CheckCircle2 className="h-5 w-5 text-success" />
    ) : tone === 'reject' ? (
      <XCircle className="h-5 w-5 text-destructive" />
    ) : (
      <Ban className="h-5 w-5 text-destructive" />
    );

  return (
    <Dialog open={!!pending} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {icon} {pending?.title}
          </DialogTitle>
          <DialogDescription>{pending?.description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="decisionNote">{pending?.noteRequired ? 'Reason (required)' : 'Note (optional)'}</Label>
            <Textarea
              id="decisionNote"
              rows={3}
              placeholder={pending?.notePlaceholder}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">This note is included in the email sent to the user.</p>
          </div>
          <ErrorNote message={error} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={confirm}
            disabled={busy}
            className={tone === 'approve' ? 'bg-success hover:bg-success/90' : 'bg-destructive hover:bg-destructive/90'}
          >
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {pending?.confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ApproveRejectButtons({
  onApprove,
  onReject,
}: {
  onApprove: () => void;
  onReject: () => void;
}) {
  return (
    <div className="flex gap-2">
      <Button
        size="sm"
        variant="outline"
        className="border-destructive/40 text-destructive hover:bg-destructive/10"
        onClick={onReject}
      >
        <XCircle className="mr-1.5 h-4 w-4" /> Reject
      </Button>
      <Button size="sm" className="bg-success hover:bg-success/90" onClick={onApprove}>
        <CheckCircle2 className="mr-1.5 h-4 w-4" /> Approve
      </Button>
    </div>
  );
}
