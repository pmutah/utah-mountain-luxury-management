import { useEffect, useMemo, useState } from 'react';
import {
  buildDeparturePlan,
  checkoutConfirmationNote,
  departureProgress,
  loadDepartureChecks,
  saveDepartureChecks,
  toggleDepartureCheck,
} from '../lib/departure-assistant';
import type { HouseId } from '../lib/market/types';

function ProgressRing({ percent }: { percent: number }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const shown = Math.max(0, Math.min(100, percent));
  const offset = circumference - (shown / 100) * circumference;
  return (
    <svg viewBox="0 0 72 72" className="h-16 w-16 shrink-0" aria-hidden="true">
      <circle cx="36" cy="36" r={radius} fill="none" stroke="var(--uml-line)" strokeWidth="6" />
      <circle
        cx="36"
        cy="36"
        r={radius}
        fill="none"
        stroke="var(--uml-gold)"
        strokeWidth="6"
        strokeLinecap={shown > 0 ? 'round' : 'butt'}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform="rotate(-90 36 36)"
      />
    </svg>
  );
}

function CheckMark({ on }: { on: boolean }) {
  return (
    <span
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
        on
          ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]'
          : 'border-[var(--uml-line)] bg-[var(--uml-surface-input)] text-transparent'
      }`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
      </svg>
    </span>
  );
}

export function DepartureCheckoutAssistant({
  house,
  wing,
  checkOutDate,
  guestName,
}: {
  house: HouseId;
  wing?: 'whole' | 'main' | 'rec' | 'garage';
  checkOutDate?: string;
  guestName?: string;
}) {
  const plan = useMemo(
    () => buildDeparturePlan({ house, wing, checkOutDate, guestName }),
    [house, wing, checkOutDate, guestName],
  );
  const [done, setDone] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    setDone(loadDepartureChecks(typeof window === 'undefined' ? undefined : window.localStorage, plan.stayKey));
    setStatus(null);
  }, [plan.stayKey]);

  const progress = departureProgress(plan.items, done);
  const note = useMemo(() => checkoutConfirmationNote(plan, done), [plan, done]);

  function onToggle(id: string) {
    const known = new Set(plan.items.map((item) => item.id));
    const next = toggleDepartureCheck(
      done.filter((item) => known.has(item)),
      id,
    );
    setDone(next);
    setStatus(null);
    saveDepartureChecks(typeof window === 'undefined' ? undefined : window.localStorage, plan.stayKey, next);
  }

  async function copyNote() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('copy unavailable');
      await navigator.clipboard.writeText(note);
      setStatus('Copied for Nora.');
    } catch {
      setStatus('Copy did not run. Select the note below.');
    }
  }

  const when = [plan.checkOutDateLabel, plan.checkOutClock ? `Leave by ${plan.checkOutClock}` : '']
    .filter(Boolean)
    .join(' · ');

  return (
    <section
      data-bot="departure-checkout-assistant"
      data-house={house}
      data-wing={plan.wing ?? 'house'}
      data-ready={progress.readyToDepart ? 'yes' : 'no'}
      data-percent={progress.percent}
      className="uml-panel w-full rounded-[28px] p-4 shadow-[var(--uml-shadow)] sm:p-6"
      aria-labelledby="departure-checkout-title"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">Checkout morning</p>
      <h2 id="departure-checkout-title" className="mt-2 text-2xl text-[var(--uml-ink)]">
        {plan.placeName}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">
        {plan.guestName ? `For ${plan.guestName}. ` : ''}
        Walk the published checkout list. When it is finished, send Nora a note so housekeeping can start if you leave early.
      </p>
      {when ? <p className="mt-2 text-sm text-[var(--uml-ink)]">{when}</p> : null}

      <div className="mt-5 flex items-center gap-4">
        <ProgressRing percent={progress.percent} />
        <div>
          <p className="text-2xl tabular-nums text-[var(--uml-ink)]">{progress.percent}%</p>
          <p className="text-sm text-[var(--uml-muted)]">
            {progress.completedCount} of {progress.totalCount} steps
          </p>
          {progress.readyToDepart ? <p className="text-sm text-[var(--uml-success)]">Ready to leave</p> : null}
        </div>
      </div>
      <div
        className="mt-4 h-1.5 overflow-hidden rounded-full bg-[var(--uml-line)]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
        aria-label={`${progress.completedCount} of ${progress.totalCount} departure steps`}
        data-bot="departure-progress"
      >
        <div className="h-full rounded-full bg-[var(--uml-gold)]" style={{ width: `${progress.percent}%` }} />
      </div>

      <ul className="mt-5 grid gap-2" data-bot="departure-list">
        {plan.items.map((item) => {
          const checked = done.includes(item.id);
          return (
            <li key={item.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                data-bot={`departure-step-${item.id}`}
                data-checked={checked ? 'yes' : 'no'}
                onClick={() => onToggle(item.id)}
                className={`flex min-h-[44px] w-full items-start gap-3 rounded-2xl border px-3 py-3 text-left text-sm leading-relaxed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)] ${
                  checked
                    ? 'border-[var(--uml-gold)] bg-[var(--uml-surface-2)] text-[var(--uml-ink)]'
                    : 'border-[var(--uml-line)] bg-[var(--uml-surface-input)] text-[var(--uml-ink)]'
                }`}
              >
                <CheckMark on={checked} />
                <span>{item.label}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <div
        className="mt-5 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-3"
        data-bot="departure-forgot"
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--uml-gold)]">Forgot anything?</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {plan.reminders.map((item) => (
            <li
              key={item.id}
              data-bot={`departure-forgot-${item.id}`}
              className="rounded-full border border-[var(--uml-line)] px-3 py-1 text-sm text-[var(--uml-ink)]"
            >
              {item.label}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5">
        <button
          type="button"
          data-bot="departure-copy-checked-out"
          onClick={() => void copyNote()}
          className="min-h-[44px] rounded-full bg-[var(--uml-gold)] px-4 text-sm font-medium text-[var(--uml-gold-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]"
        >
          We've Checked Out
        </button>
        {status ? (
          <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="departure-copy-status" aria-live="polite">
            {status}
          </p>
        ) : null}
        <h3 className="mt-5 text-sm font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">Note for Nora</h3>
        <pre
          data-bot="departure-note"
          className="mt-2 overflow-auto whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 font-sans text-sm leading-relaxed text-[var(--uml-ink)]"
        >
          {note}
        </pre>
      </div>
    </section>
  );
}
