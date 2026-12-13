/**
 * Side 1 owner desk for orphan nights between confirmed stays.
 *
 * Alpine Pine and Fresh Snow both read `--uml-*` tokens. A partner session
 * passes `hideLindon` and never sees Lindon in the pills, gaps, chart, brief,
 * or CSV. Decisions already stored for Lindon stay on disk.
 */
import * as React from 'react';
import type { Reservation } from '../lib/api';
import {
  ORPHAN_DECISION_STATUSES,
  ORPHAN_HORIZONS,
  ORPHAN_HOUSE_PILL,
  ORPHAN_NOTE_LIMIT,
  ORPHAN_STATUS_LABEL,
  PLAY_LABEL,
  SHAPE_LABEL,
  emptyOrphanDecisions,
  formatOrphanHorizon,
  formatOrphanMean,
  isOrphanStatus,
  loadOrphanDecisions,
  projectOrphanDesk,
  saveOrphanDecisions,
  setOrphanDecision,
  visibleOrphanHouses,
  type OrphanDecisionState,
  type OrphanGap,
  type OrphanHorizon,
  type OrphanHouseFilter,
  type OrphanLengthFilter,
  type OrphanStatusFilter,
  type OrphanSummary,
} from '../lib/orphan-nights';

export type OrphanNightsDeskProps = {
  reservations: Reservation[];
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="orphan-nights-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="orphan-nights-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="orphan-nights-desk"] button,
[data-bot="orphan-nights-desk"] select,
[data-bot="orphan-nights-desk"] textarea,
[data-bot="orphan-nights-desk"] input,
[data-bot="orphan-nights-desk"] summary {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="orphan-nights-desk"] *,
  [data-bot="orphan-nights-desk"] *::before,
  [data-bot="orphan-nights-desk"] *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipIdle =
  'rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn =
  'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const field =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]';
const actionBtn =
  'rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-4 py-2 text-xs uppercase tracking-[0.14em] text-[var(--uml-ink)]';

const LENGTHS: readonly { id: OrphanLengthFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: '1', label: '1n' },
  { id: '2', label: '2n' },
  { id: '3-4', label: '3-4n' },
];

const STATUS_FILTERS: readonly { id: OrphanStatusFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'actioned', label: 'Actioned' },
];

function readStored(hideLindon: boolean): OrphanDecisionState {
  if (typeof window === 'undefined') return emptyOrphanDecisions();
  return loadOrphanDecisions(window.localStorage, { hideLindon });
}

const CHART_W = 720;
const CHART_H = 232;
const BASELINE = 190;
const PLOT_H = 168;

function Pill({ pressed, bot, onClick, children }: { pressed: boolean; bot: string; onClick: () => void; children: string }) {
  return (
    <button type="button" className={pressed ? chipOn : chipIdle} aria-pressed={pressed} data-bot={bot} onClick={onClick}>
      {children}
    </button>
  );
}

function Stat({ label, value, detail, bot }: { label: string; value: string; detail: string; bot: string }) {
  return (
    <article
      className="rounded-2xl border px-4 py-3"
      style={{ borderColor: 'var(--uml-line)', background: 'var(--uml-surface-2)' }}
      data-bot={bot}
      data-value={value}
    >
      <p className="text-[10px] uppercase tracking-[0.16em]" style={{ color: 'var(--uml-muted)' }}>
        {label}
      </p>
      <p className="uml-num mt-2 text-2xl">{value}</p>
      <p className="mt-1 text-xs leading-5" style={{ color: 'var(--uml-muted)' }}>
        {detail}
      </p>
    </article>
  );
}

function chartTitle(summary: OrphanSummary): string {
  const lengths = summary.byLength.map((row) => `${row.nights}-night ${row.gaps}`).join(', ');
  const houses = summary.byHouse.map((row) => `${row.shortLabel} ${row.gaps}`).join(', ');
  return `Orphan gaps by length and house. Lengths: ${lengths}. Houses: ${houses}.`;
}

function GapChart({ summary }: { summary: OrphanSummary }) {
  const titleId = React.useId();
  const title = chartTitle(summary);
  const max = Math.max(1, ...summary.byLength.map((row) => row.gaps), ...summary.byHouse.map((row) => row.gaps));

  return (
    <div className="mt-5">
      <svg
        viewBox={`0 0 ${CHART_W} ${CHART_H}`}
        className="w-full"
        role="img"
        aria-labelledby={titleId}
        data-bot="orphan-nights-chart"
        data-gaps={summary.gaps}
      >
        <title id={titleId}>{title}</title>
        <line x1={16} y1={BASELINE} x2={344} y2={BASELINE} stroke="var(--uml-line)" />
        <line x1={376} y1={BASELINE} x2={704} y2={BASELINE} stroke="var(--uml-line)" />
        {summary.byLength.map((row, index) => {
          const slot = 328 / summary.byLength.length;
          const barW = Math.min(26, slot * 0.46);
          const height = (row.gaps / max) * PLOT_H;
          const cx = 16 + index * slot + slot / 2;
          return (
            <g key={row.nights} data-bot="orphan-nights-length-bar" data-nights={row.nights} data-gaps={row.gaps}>
              <rect x={cx - barW / 2} y={BASELINE - height} width={barW} height={height} rx={3} fill="var(--uml-gold)">
                <title>{`${row.nights}-night gaps: ${row.gaps}`}</title>
              </rect>
              <text x={cx} y={CHART_H - 14} textAnchor="middle" fontSize="11" fill="var(--uml-muted)">
                {`${row.nights}n`}
              </text>
            </g>
          );
        })}
        {summary.byHouse.map((row, index) => {
          const slot = 328 / Math.max(1, summary.byHouse.length);
          const barW = Math.min(26, slot * 0.46);
          const height = (row.gaps / max) * PLOT_H;
          const cx = 376 + index * slot + slot / 2;
          return (
            <g key={row.house} data-bot="orphan-nights-house-bar" data-house={row.house} data-gaps={row.gaps}>
              <rect x={cx - barW / 2} y={BASELINE - height} width={barW} height={height} rx={3} fill="var(--uml-glacier)">
                <title>{`${row.label}: ${row.gaps} gaps, ${row.nights} nights`}</title>
              </rect>
              <text x={cx} y={CHART_H - 14} textAnchor="middle" fontSize="11" fill="var(--uml-muted)">
                {row.shortLabel}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="mt-2 text-xs" style={{ color: 'var(--uml-muted)' }}>
        Gold bars count gaps by length. Glacier bars count gaps by house.
      </p>
    </div>
  );
}

function GapCard({
  gap,
  onStatus,
  onNote,
  onCopy,
}: {
  gap: OrphanGap;
  onStatus: (key: string, value: string) => void;
  onNote: (key: string, value: string) => void;
  onCopy: (text: string) => void;
}) {
  const draftText = `${gap.outreachDrafts.extendDepartureDraft}\n\n${gap.outreachDrafts.arriveEarlyDraft}`;
  return (
    <article
      className="rounded-2xl border p-4"
      style={{ borderColor: 'var(--uml-line)', background: 'var(--uml-surface-2)' }}
      data-bot="orphan-nights-gap"
      data-house={gap.house}
      data-start={gap.startIso}
      data-end={gap.endIso}
      data-nights={gap.gapNights}
      data-shape={gap.shape}
      data-play={gap.recommendedPlay}
      data-status={gap.status}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-medium">{gap.houseLabel}</h3>
        <p className="uml-num text-sm" data-bot="orphan-nights-span">
          {gap.startIso} → {gap.endIso}
        </p>
      </div>
      <p className="mt-2 text-sm" style={{ color: 'var(--uml-muted)' }}>
        {gap.gapNights === 1 ? '1 night' : `${gap.gapNights} nights`} · {SHAPE_LABEL[gap.shape]} · {PLAY_LABEL[gap.recommendedPlay]}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {gap.weekdayBadges.map((day) => (
          <span
            key={`${gap.key}-${day}`}
            className="rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.14em]"
            style={{ borderColor: 'var(--uml-line)', color: 'var(--uml-muted)' }}
            data-bot="orphan-nights-weekday"
          >
            {day}
          </span>
        ))}
      </div>
      <p className="mt-3 text-sm leading-6">
        After {gap.previousGuestLabel}, out {gap.previousCheckOut}. Before {gap.nextGuestLabel}, in {gap.nextCheckIn}.
      </p>
      <p className="mt-2 text-sm leading-6">{gap.playLine}</p>
      <p className="mt-2 text-sm leading-6" data-bot="orphan-nights-care">
        {gap.houseCare}
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm" style={{ color: 'var(--uml-muted)' }}>
          Decision
          <select
            value={gap.status}
            data-bot="orphan-nights-decision"
            className={field}
            onChange={(event) => onStatus(gap.key, event.target.value)}
          >
            {ORPHAN_DECISION_STATUSES.map((status) => (
              <option key={status} value={status}>
                {ORPHAN_STATUS_LABEL[status]}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm" style={{ color: 'var(--uml-muted)' }}>
          Owner note
          <input
            value={gap.note}
            maxLength={ORPHAN_NOTE_LIMIT}
            data-bot="orphan-nights-note"
            className={field}
            onChange={(event) => onNote(gap.key, event.target.value)}
          />
        </label>
      </div>
      <details className="mt-4" data-bot="orphan-nights-drafts">
        <summary className="cursor-pointer text-sm">Extension outreach drafts</summary>
        <h4 className="mt-3 text-sm font-medium">Extra night after checkout</h4>
        <pre className="mt-2 whitespace-pre-wrap font-sans text-sm leading-6">{gap.outreachDrafts.extendDepartureDraft}</pre>
        <h4 className="mt-3 text-sm font-medium">Earlier arrival</h4>
        <pre className="mt-2 whitespace-pre-wrap font-sans text-sm leading-6">{gap.outreachDrafts.arriveEarlyDraft}</pre>
        <button type="button" className={`${actionBtn} mt-3`} data-bot="orphan-nights-copy-draft" onClick={() => onCopy(draftText)}>
          Copy drafts
        </button>
      </details>
    </article>
  );
}

export function OrphanNightsDesk({ reservations, hideLindon = false, todayIso }: OrphanNightsDeskProps) {
  const headingId = React.useId();
  const stays = Array.isArray(reservations) ? reservations : [];
  const houses = React.useMemo(() => visibleOrphanHouses(hideLindon), [hideLindon]);
  const [house, setHouse] = React.useState<OrphanHouseFilter>('all');
  const [horizon, setHorizon] = React.useState<OrphanHorizon>(90);
  const [length, setLength] = React.useState<OrphanLengthFilter>('all');
  const [status, setStatus] = React.useState<OrphanStatusFilter>('all');
  const [decisions, setDecisions] = React.useState<OrphanDecisionState>(() => readStored(hideLindon));
  const [notice, setNotice] = React.useState('');
  const [copyBox, setCopyBox] = React.useState('');
  const copyRef = React.useRef<HTMLTextAreaElement | null>(null);
  const pendingSelect = React.useRef(false);
  const hideRef = React.useRef(hideLindon);
  const activeHouse: OrphanHouseFilter = hideLindon && house === 'lindon' ? 'all' : house;

  React.useEffect(() => {
    if (hideLindon && house === 'lindon') setHouse('all');
  }, [hideLindon, house]);

  React.useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    setDecisions(readStored(hideLindon));
  }, [hideLindon]);

  React.useEffect(() => {
    if (!pendingSelect.current) return;
    const node = copyRef.current;
    node?.focus();
    node?.select();
  }, [copyBox, notice]);

  const model = React.useMemo(
    () =>
      projectOrphanDesk({
        reservations: stays,
        hideLindon,
        todayIso,
        horizon,
        house: activeHouse,
        length,
        status,
        decisions,
      }),
    [stays, hideLindon, todayIso, horizon, activeHouse, length, status, decisions],
  );

  function commit(next: OrphanDecisionState) {
    setDecisions(next);
    if (typeof window === 'undefined') return;
    saveOrphanDecisions(window.localStorage, next, { hideLindon });
  }

  async function copyText(text: string) {
    setCopyBox(text);
    pendingSelect.current = true;
    const node = copyRef.current;
    if (node) node.value = text;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      pendingSelect.current = false;
      setNotice('Copied.');
    } catch {
      pendingSelect.current = true;
      setNotice('Clipboard was blocked. The text is selected.');
      node?.focus();
      node?.select();
    }
  }

  function downloadCsv() {
    const blob = new Blob([model.csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'uml-orphan-nights.csv';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setNotice('Downloaded the CSV for this view.');
  }

  function onStatus(key: string, value: string) {
    if (!isOrphanStatus(value)) return;
    commit(setOrphanDecision(decisions, key, { status: value }, { hideLindon }));
  }

  function onNote(key: string, value: string) {
    commit(setOrphanDecision(decisions, key, { note: value }, { hideLindon }));
  }

  return (
    <section
      data-bot="orphan-nights-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={model.todayIso}
      data-gap-count={model.summary.gaps}
      data-open-gaps={model.summary.openGaps}
      aria-labelledby={headingId}
      className="rounded-[28px] p-5 sm:p-6"
    >
      <style>{DESK_CSS}</style>
      <p className="text-[10px] uppercase tracking-[0.18em]" style={{ color: 'var(--uml-gold)' }}>
        Owner ops
      </p>
      <h2 id={headingId} className="font-display mt-2 text-3xl">
        Gap-night recovery
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-6" style={{ color: 'var(--uml-muted)' }}>
        Orphan windows of one to four nights between confirmed stays. Hold a night for house care, relax a minimum
        stay, or ask an adjacent guest about an extra night. This desk does not invent rates or revenue.
      </p>

      <div className="mt-5 flex flex-col gap-4">
        <fieldset>
          <legend className="text-[10px] uppercase tracking-[0.16em]" style={{ color: 'var(--uml-muted)' }}>
            House
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            <Pill pressed={activeHouse === 'all'} bot="orphan-nights-house-all" onClick={() => setHouse('all')}>
              All
            </Pill>
            {houses.map((id) => (
              <Pill key={id} pressed={activeHouse === id} bot={`orphan-nights-house-${id}`} onClick={() => setHouse(id)}>
                {ORPHAN_HOUSE_PILL[id]}
              </Pill>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-[10px] uppercase tracking-[0.16em]" style={{ color: 'var(--uml-muted)' }}>
            Horizon
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {ORPHAN_HORIZONS.map((item) => (
              <Pill
                key={item}
                pressed={horizon === item}
                bot={`orphan-nights-horizon-${item}`}
                onClick={() => setHorizon(item)}
              >
                {formatOrphanHorizon(item)}
              </Pill>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-[10px] uppercase tracking-[0.16em]" style={{ color: 'var(--uml-muted)' }}>
            Gap length
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {LENGTHS.map((item) => (
              <Pill
                key={item.id}
                pressed={length === item.id}
                bot={`orphan-nights-length-${item.id}`}
                onClick={() => setLength(item.id)}
              >
                {item.label}
              </Pill>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-[10px] uppercase tracking-[0.16em]" style={{ color: 'var(--uml-muted)' }}>
            Status
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {STATUS_FILTERS.map((item) => (
              <Pill
                key={item.id}
                pressed={status === item.id}
                bot={`orphan-nights-status-${item.id}`}
                onClick={() => setStatus(item.id)}
              >
                {item.label}
              </Pill>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          bot="orphan-nights-kpi-open"
          label="Open Orphan Gaps"
          value={String(model.summary.openGaps)}
          detail="Still waiting on an owner decision."
        />
        <Stat
          bot="orphan-nights-kpi-nights"
          label="Unbooked Gap Nights"
          value={String(model.summary.unbookedNights)}
          detail="Nights on gaps that are not marked filled."
        />
        <Stat
          bot="orphan-nights-kpi-weekend"
          label="Weekend-Touching"
          value={String(model.summary.weekendTouching)}
          detail="Gaps that include a Friday or Saturday night."
        />
        <Stat
          bot="orphan-nights-kpi-actioned"
          label="Actioned / Resolved"
          value={`${model.summary.actioned} / ${model.summary.resolved}`}
          detail="Filled, skipped, or house-care holds count as resolved."
        />
      </div>
      <p className="mt-3 text-sm" data-bot="orphan-nights-mean" style={{ color: 'var(--uml-muted)' }}>
        Mean gap length (nights): {formatOrphanMean(model.summary.meanNights)}
      </p>

      <GapChart summary={model.summary} />

      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" className={actionBtn} data-bot="orphan-nights-copy-brief" onClick={() => void copyText(model.brief)}>
          Copy action brief
        </button>
        <button type="button" className={actionBtn} data-bot="orphan-nights-export-csv" onClick={downloadCsv}>
          Download CSV
        </button>
      </div>
      <p className="mt-3 min-h-5 text-sm" data-bot="orphan-nights-notice" aria-live="polite" style={{ color: 'var(--uml-muted)' }}>
        {notice}
      </p>

      {model.emptyMessage ? (
        <p className="mt-5 text-sm leading-6" data-bot="orphan-nights-empty" style={{ color: 'var(--uml-muted)' }}>
          {model.emptyMessage}
        </p>
      ) : (
        <div className="mt-5 grid gap-4">
          {model.gaps.map((gap) => (
            <GapCard key={gap.key} gap={gap} onStatus={onStatus} onNote={onNote} onCopy={(text) => void copyText(text)} />
          ))}
        </div>
      )}

      <label className="mt-5 block text-sm" style={{ color: 'var(--uml-muted)' }}>
        Text ready to copy
        <textarea
          ref={copyRef}
          readOnly
          rows={6}
          value={copyBox}
          data-bot="orphan-nights-copy-box"
          className={`${field} font-sans leading-6`}
        />
      </label>
    </section>
  );
}
