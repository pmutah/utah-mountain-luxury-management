import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { Reservation } from '../lib/api';
import {
  analyzeCalendarParity,
  calendarDeskLead,
  calendarHousePills,
  focusCalendarParity,
  type CalendarHouse,
  type CalendarParityReport,
  type RiskTiming,
} from '../lib/calendar-parity';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const DESK_CSS = `
[data-bot="calendar-parity-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="calendar-parity-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="calendar-parity-desk"] button,
  [data-bot="calendar-parity-desk"] textarea {
    transition: none;
  }
}
`;

const ACCENT = {
  P0: 'var(--uml-danger)',
  P1: 'var(--uml-gold)',
  P2: 'var(--uml-glacier)',
} as const;

type RiskRow = {
  id: string;
  severity: 'P0' | 'P1' | 'P2';
  summary: string;
  timing: RiskTiming | null;
};

function badgeTone(view: CalendarParityReport): string {
  if (view.counts.p0 > 0) return 'var(--uml-danger)';
  if (view.counts.p1 > 0) return 'var(--uml-gold)';
  return 'var(--uml-success)';
}

function timingLabel(timing: RiskTiming): string {
  if (timing === 'today') return 'Today';
  if (timing === 'upcoming') return 'Ahead';
  return 'Past';
}

function RiskSection({
  bot,
  title,
  detail,
  accent,
  rows,
}: {
  bot: string;
  title: string;
  detail: string;
  accent: string;
  rows: RiskRow[];
}) {
  return (
    <section className="mt-8" data-bot={bot} data-count={rows.length}>
      <h3 className="font-display text-2xl" style={{ color: accent }}>
        {title}
        <span className="uml-num ml-2 text-lg">{rows.length}</span>
      </h3>
      <p className="mt-1 max-w-xl text-sm leading-6 text-[var(--uml-muted)]">{detail}</p>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--uml-muted)]">None in this view.</p>
      ) : (
        <ul className="mt-3 grid gap-3">
          {rows.map((row) => (
            <li
              key={row.id}
              data-bot="calendar-parity-card"
              data-severity={row.severity}
              data-timing={row.timing ?? 'none'}
              className="rounded-2xl border px-4 py-3"
              style={{ borderColor: 'var(--uml-line)', borderLeftWidth: 3, borderLeftColor: accent }}
            >
              {row.timing ? (
                <p className="text-[10px] uppercase tracking-[0.16em]" style={{ color: accent }}>
                  {timingLabel(row.timing)}
                </p>
              ) : null}
              <p className="text-sm leading-6">{row.summary}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function CalendarParityDesk({
  reservations,
  hideLindon = false,
  todayIso,
}: {
  reservations: Reservation[];
  hideLindon?: boolean;
  todayIso?: string;
}) {
  const [house, setHouse] = useState<'all' | CalendarHouse>('all');
  const [copied, setCopied] = useState(false);
  const [copyNote, setCopyNote] = useState('');
  const briefRef = useRef<HTMLTextAreaElement | null>(null);
  const pills = calendarHousePills(hideLindon);
  const selected = house === 'lindon' && hideLindon ? 'all' : house;
  const report = useMemo(
    () => analyzeCalendarParity(reservations, { hideLindon, todayIso }),
    [reservations, hideLindon, todayIso],
  );
  const view = useMemo(() => focusCalendarParity(report, selected), [report, selected]);
  const tone = badgeTone(view);
  const briefRows = Math.min(18, Math.max(10, view.brief.split('\n').length));

  useEffect(() => {
    if (hideLindon && house === 'lindon') setHouse('all');
  }, [hideLindon, house]);

  useEffect(() => {
    setCopied(false);
    setCopyNote('');
  }, [view.brief]);

  useEffect(() => {
    if (!copied || typeof window === 'undefined') return;
    const id = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  async function copyBrief() {
    const text = view.brief;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setCopyNote('');
      setCopied(true);
    } catch {
      const node = briefRef.current;
      node?.focus();
      node?.select();
      setCopied(false);
      setCopyNote('Clipboard was blocked. The brief is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-3xl rounded-3xl p-6 sm:p-8"
      data-bot="calendar-parity-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-house={selected}
      data-health={view.allClear ? 'clear' : 'attention'}
      aria-label="Calendar parity and turnaround desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-4xl">Calendar parity</h2>
          <p
            data-bot="calendar-parity-health"
            data-health={view.allClear ? 'clear' : 'attention'}
            data-p0={view.counts.p0}
            data-p1={view.counts.p1}
            data-p2={view.counts.p2}
            className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs uppercase tracking-[0.16em]"
            style={{ borderColor: tone, color: tone }}
          >
            {view.allClear ? <ShieldCheck size={14} aria-hidden /> : <ShieldAlert size={14} aria-hidden />}
            {view.healthLabel}
          </p>
        </div>
        <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--uml-muted)]">{calendarDeskLead(hideLindon)}</p>
        <p className="mt-2 text-xs uppercase tracking-[0.16em] text-[var(--uml-muted)]">
          {view.scanned} active {view.scanned === 1 ? 'stay' : 'stays'}
          {view.todayIso ? ` · as of ${view.todayIso}` : ''}
        </p>
      </header>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="calendar-parity-houses" role="group" aria-label="House filter">
        {pills.map((pill) => {
          const active = selected === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              data-bot={`calendar-parity-house-${pill.id}`}
              aria-pressed={active}
              onClick={() => setHouse(pill.id)}
              className="rounded-full border px-4 py-2 text-xs uppercase tracking-[0.16em]"
              style={{
                borderColor: active ? 'var(--uml-gold)' : 'var(--uml-line)',
                background: active ? 'var(--uml-gold)' : 'transparent',
                color: active ? 'var(--uml-gold-ink)' : 'var(--uml-ink)',
              }}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      <RiskSection
        bot="calendar-parity-p0"
        title="Double-booking"
        detail="Two active stays share a night on the same house or River unit. A whole-house River stay also collides with a wing on that night."
        accent={ACCENT.P0}
        rows={view.collisions}
      />
      <RiskSection
        bot="calendar-parity-p1"
        title="Same-day turnaround"
        detail="Checkout morning and the next check-in are the same day. That is the call for housekeeping, and for the hot tub or sauna when the stay uses one."
        accent={ACCENT.P1}
        rows={view.turnarounds}
      />
      <RiskSection
        bot="calendar-parity-p2"
        title="Date and channel notes"
        detail="Checkout is not after check-in, the stay is longer than 30 nights, or the channel label is missing."
        accent={ACCENT.P2}
        rows={view.anomalies}
      />

      <div className="mt-8 border-t border-[var(--uml-line)] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl">Alert brief</h3>
          <button
            type="button"
            data-bot="calendar-parity-copy"
            className="uml-gold-btn inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs uppercase tracking-[0.16em]"
            onClick={() => void copyBrief()}
          >
            {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
            {copied ? 'Copied' : 'Copy Alert Brief'}
          </button>
        </div>
        {copyNote ? (
          <p className="mt-2 text-sm text-[var(--uml-muted)]" role="status">
            {copyNote}
          </p>
        ) : null}
        <textarea
          ref={briefRef}
          readOnly
          rows={briefRows}
          spellCheck={false}
          data-bot="calendar-parity-brief"
          aria-label="Calendar parity alert brief"
          value={view.brief}
          className="mt-3 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] p-4 text-sm leading-6 text-[var(--uml-ink)]"
        />
      </div>
    </section>
  );
}
