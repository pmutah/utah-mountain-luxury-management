import { useState, type FormEvent } from 'react';
import { formatCurrency, type Reservation } from '../lib/api';
import { usdCents, type PayoutPlatform } from '../lib/channel-payout';

type ImportRequest = { mode: 'statement'; platform: PayoutPlatform; csv: string } | { mode: 'airbnb-notices' };
type ImportInput = ImportRequest | { mode: 'statement'; platform: PayoutPlatform; file: File };
type ImportResult = {
  preview: boolean;
  matched: number;
  changed: number;
  unchanged: number;
  unmatched: number;
  skipped: number;
  remaining?: number;
  issues: string[];
  changes: Array<{ confirmationCode: string; previousUsd: number | null; payoutUsd: number }>;
};
type VerificationRequest = {
  mode: 'verify';
  reservationId: string;
  amountUsd: string;
  expectedVersion?: number;
};

async function postPayout(body: (ImportRequest & { apply?: boolean }) | VerificationRequest) {
  const response = await fetch('/api/reservations/channel-payouts', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => null) as { error?: string; message?: string } | null;
    throw new Error(detail?.error || detail?.message || `Channel payout request failed (${response.status}).`);
  }
  return response;
}

export function ChannelPayoutImport({ onApplied }: { onApplied: () => Promise<void> }) {
  const [platform, setPlatform] = useState<PayoutPlatform>('airbnb');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<ImportRequest['mode'] | 'apply' | null>(null);
  const [error, setError] = useState('');
  const [review, setReview] = useState<{ request: ImportRequest; result: ImportResult } | null>(null);

  function clearReview() {
    setReview(null);
    setError('');
  }

  async function run(input: ImportInput, apply = false) {
    if (busy) return;
    setBusy(apply ? 'apply' : input.mode);
    clearReview();
    try {
      const request: ImportRequest = 'file' in input
        ? { mode: input.mode, platform: input.platform, csv: await input.file.text() }
        : input;
      if (request.mode === 'statement' && !request.csv.trim()) throw new Error('The CSV is empty.');
      const response = await postPayout(apply ? { ...request, apply: true } : request);
      const result = await response.json() as ImportResult;
      if (result?.preview !== !apply || !Array.isArray(result.changes) || !Array.isArray(result.issues)) {
        throw new Error('The channel payout service returned an unexpected result.');
      }
      setReview({ request, result });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Channel payouts could not be reconciled.');
    } finally {
      if (apply) {
        // A failed response can follow a partial write. Refresh and require a new preview before retrying.
        try {
          await onApplied();
        } catch {
          setError((message) => `${message ? `${message} ` : ''}The dashboard could not be refreshed.`);
        }
      }
      setBusy(null);
    }
  }

  const result = review?.result;
  const source = review?.request.mode === 'statement'
    ? review.request.platform === 'airbnb' ? 'Airbnb CSV' : 'Vrbo CSV'
    : 'Airbnb notices';

  return (
    <details className="uml-panel rounded-3xl p-4 sm:p-5" data-bot="channel-payout-import">
      <summary className="cursor-pointer font-semibold">Import paid channel payouts</summary>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        Download a CSV from <strong>Airbnb Earnings &gt; Paid</strong> or <strong>Vrbo Payments &gt; Payment history</strong>.
        Import only funds paid out, not upcoming payouts or booking totals. Review the matches before applying.
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          Platform
          <select
            value={platform}
            disabled={Boolean(busy)}
            className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-2"
            onChange={(event) => {
              setPlatform(event.target.value === 'vrbo' ? 'vrbo' : 'airbnb');
              clearReview();
            }}
          >
            <option value="airbnb">Airbnb</option>
            <option value="vrbo">Vrbo</option>
          </select>
        </label>
        <label className="grid max-w-full gap-1 text-sm">
          Paid statement CSV
          <input
            type="file"
            accept=".csv,text/csv"
            disabled={Boolean(busy)}
            className="max-w-full py-2"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              clearReview();
            }}
          />
        </label>
        <button type="button" className="uml-nav disabled:opacity-50" data-bot="channel-payout-preview" disabled={!file || Boolean(busy)} onClick={() => file && void run({ mode: 'statement', platform, file })}>
          {busy === 'statement' ? 'Previewing…' : 'Preview CSV'}
        </button>
        <button type="button" className="uml-nav disabled:opacity-50" data-bot="channel-payout-airbnb-notices" disabled={Boolean(busy)} onClick={() => void run({ mode: 'airbnb-notices' })}>
          {busy === 'airbnb-notices' ? 'Checking notices…' : 'Sync paid Airbnb notices'}
        </button>
      </div>
      <p className="mt-2 text-xs text-[var(--uml-muted)]">Airbnb notice sync previews matching paid notices from the connected guest mailbox.</p>
      {busy === 'apply' && <p className="mt-3 text-sm" role="status">Applying changes and refreshing…</p>}
      {error && <p className="mt-3 text-sm text-rose-400" role="alert">{error}</p>}
      {review && result && (
        <div className="mt-3 space-y-2 border-t border-[var(--uml-line)] pt-3 text-sm" data-bot="channel-payout-result">
          <p role="status">
            {source} {result.preview ? 'preview — nothing saved.' : 'applied.'} {result.matched} matched,{' '}
            {result.changed} {result.preview ? 'to change' : 'changed'}, {result.unchanged} unchanged,{' '}
            {result.unmatched} unmatched, {result.skipped} skipped.
          </p>
          {result.issues.length > 0 && (
            <ul aria-label="Payout mismatches and issues" className="list-disc space-y-1 pl-5 text-amber-300">
              {result.issues.map((issue, index) => <li key={`${index}:${issue}`} className="break-words">{issue}</li>)}
            </ul>
          )}
          {/* Prior amounts may be legacy estimates; only show the paid amount being reconciled. */}
          {result.changes.length > 0 && (
            <ul aria-label="Payout changes" className="max-h-48 space-y-1 overflow-y-auto">
              {result.changes.map(({ confirmationCode, payoutUsd }) => (
                <li key={confirmationCode}>
                  {confirmationCode}: {formatCurrency(payoutUsd)} {result.preview ? 'to record' : 'recorded'}
                </li>
              ))}
            </ul>
          )}
          {result.preview && result.changed > 0 && (
            <button type="button" className="uml-nav disabled:opacity-50" data-bot="channel-payout-apply" disabled={Boolean(busy)} onClick={() => void run(review.request, true)}>
              Apply payout changes
            </button>
          )}
          {!result.preview && (result.remaining ?? 0) > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <p>{result.remaining} more payout changes to review.</p>
              <button type="button" className="uml-nav disabled:opacity-50" disabled={Boolean(busy)} onClick={() => void run(review.request)}>
                Preview remaining payouts
              </button>
            </div>
          )}
        </div>
      )}
    </details>
  );
}

export function ChannelPayoutVerification({
  stay,
  disabled,
  saving,
  onSavingChange,
  onSaved,
}: {
  stay: Reservation;
  disabled: boolean;
  saving: boolean;
  onSavingChange: (saving: boolean) => void;
  onSaved: () => Promise<void>;
}) {
  const [amount, setAmount] = useState('');
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    const cents = usdCents(amount);
    if (cents === undefined) {
      setNotice({ text: 'Enter a USD amount with up to two decimal places, like 123.45 or -45.00.', error: true });
      return;
    }
    const absolute = Math.abs(cents);
    const amountUsd = `${cents < 0 ? '-' : ''}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, '0')}`;
    onSavingChange(true);
    setNotice(null);
    let saved = false;
    try {
      await postPayout({ mode: 'verify', reservationId: stay.id, amountUsd, expectedVersion: stay.version });
      saved = true;
      setAmount('');
      await onSaved();
      setNotice({ text: 'Verified payout saved.' });
    } catch (err) {
      setNotice({
        text: saved
          ? 'Payout saved, but the dossier could not refresh. Use Refresh dossier before editing it again.'
          : err instanceof Error ? err.message : 'The payout could not be saved.',
        error: true,
      });
    } finally {
      onSavingChange(false);
    }
  }

  return (
    <details className="mt-4 border-t border-[var(--uml-line)] pt-3">
      <summary className="cursor-pointer text-sm font-semibold">Record verified payout</summary>
      <form className="mt-2 space-y-2" onSubmit={(event) => void verify(event)}>
        <p className="text-sm text-[var(--uml-muted)]">Enter the net amount already paid out for this booking. Use a negative amount for a net refund.</p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid gap-1 text-sm">
            Net payout (USD)
            <input
              className="w-40 rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-2 text-base"
              type="text"
              inputMode="decimal"
              value={amount}
              placeholder="123.45"
              disabled={disabled}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
          <button type="submit" className="uml-nav disabled:opacity-50" data-bot="channel-payout-verify" disabled={disabled}>
            {saving ? 'Saving…' : 'Save verified payout'}
          </button>
        </div>
        {notice && <p role={notice.error ? 'alert' : 'status'} className={`text-sm ${notice.error ? 'text-rose-400' : 'text-[var(--uml-muted)]'}`}>{notice.text}</p>}
      </form>
    </details>
  );
}
