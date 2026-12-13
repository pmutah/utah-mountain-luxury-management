import * as React from 'react';
import type { HouseId } from '../lib/market/types';
import {
  COUPLES_HOUSES,
  COUPLES_HOUSE_LABEL,
  COUPLES_SEASON_LABEL,
  COUPLES_SEASONS,
  COUPLES_THEME_LABEL,
  COUPLES_THEMES,
  MILESTONE_LIMIT,
  NOTE_LIMIT,
  createCouplesRetreat,
  isCouplesHouse,
  loadCouplesRetreat,
  planCouplesRetreat,
  resetCouplesRetreat,
  saveCouplesRetreat,
  type CouplesCheckItem,
  type CouplesDay,
  type CouplesHouse,
  type CouplesRetreatDraft,
  type CouplesStop,
  type CouplesStopKind,
} from '../lib/couples-retreat';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const GUIDE_CSS = `
[data-bot="couples-retreat-guide"] {
  color: var(--uml-ink);
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 12%, transparent), transparent 240px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="couples-retreat-guide"] .couples-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="couples-retreat-guide"] :is(a, button, input, textarea):focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
[data-bot="couples-retreat-guide"] input[type="checkbox"] {
  accent-color: var(--uml-gold);
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="couples-retreat-guide"] :is(a, button, input, textarea) {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="couples-retreat-guide"] *,
  [data-bot="couples-retreat-guide"] *::before,
  [data-bot="couples-retreat-guide"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';

const STOP_GROUPS: readonly { kind: CouplesStopKind; label: string }[] = [
  { kind: 'dining', label: 'Date-night dining' },
  { kind: 'overlook', label: 'Scenic overlooks' },
  { kind: 'art', label: 'Art and museum' },
  { kind: 'spa', label: 'Spa searches' },
  { kind: 'bakery', label: 'Bakery searches' },
];

export type CouplesRetreatGuideProps = {
  house?: HouseId | 'together';
  month?: number;
};

function chipClass(active: boolean): string {
  if (active) {
    return `rounded-full bg-[var(--uml-gold)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--uml-gold-ink)] ${FOCUS}`;
  }
  return `rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)] ${FOCUS}`;
}

export function CouplesRetreatGuide({ house, month }: CouplesRetreatGuideProps) {
  const controlled = isCouplesHouse(house);
  const [picked, setPicked] = React.useState<CouplesHouse>(isCouplesHouse(house) ? house : 'river');
  const active: CouplesHouse = isCouplesHouse(house) ? house : picked;
  const [draft, setDraft] = React.useState<CouplesRetreatDraft>(() =>
    createCouplesRetreat({ house: isCouplesHouse(house) ? house : 'river', month }),
  );
  const [ready, setReady] = React.useState<CouplesHouse | null>(null);
  const [notice, setNotice] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const milestoneId = React.useId();
  const noteId = React.useId();

  React.useEffect(() => {
    const loaded = loadCouplesRetreat(window.localStorage, active, month);
    setDraft(loaded.saved ? loaded.draft : createCouplesRetreat({ house: active, month }));
    setReady(active);
  }, [active, month]);

  React.useEffect(() => {
    if (ready !== active || draft.house !== active) return;
    saveCouplesRetreat(window.localStorage, draft);
  }, [active, draft, ready]);

  const current = draft.house === active ? draft : createCouplesRetreat({ house: active, month });
  const plan = planCouplesRetreat(current);

  function commit(next: CouplesRetreatDraft) {
    setDraft(createCouplesRetreat(next));
    setNotice('');
  }

  function toggle(id: string) {
    const ids = current.checkedIds.includes(id)
      ? current.checkedIds.filter((item) => item !== id)
      : [...current.checkedIds, id];
    commit({ ...current, checkedIds: ids });
  }

  async function copySheet() {
    const node = sheetRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(plan.sheet);
      setNotice("Copied the Couples' Weekend Escape Sheet.");
    } catch {
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The sheet is selected in the box.');
    }
  }

  function resetSheet() {
    setDraft(resetCouplesRetreat(window.localStorage, active, month));
    setNotice('Weekend sheet reset.');
  }

  return (
    <section
      data-bot="couples-retreat-guide"
      data-themes="alpine-pine fresh-snow"
      data-house={plan.house}
      data-theme={plan.theme}
      data-season={plan.season}
      data-month={month ?? ''}
      data-sleeps={plan.sleeps}
      className="rounded-[28px] p-5 text-[var(--uml-ink)] sm:p-7"
      aria-labelledby="couples-retreat-title"
    >
      <style>{GUIDE_CSS}</style>
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">Honeymoon & anniversary</p>
      <h2 id="couples-retreat-title" className="mt-2 font-display text-4xl text-[var(--uml-ink)]">
        Utah Mountain couples' weekend
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
        A three-day pace for a honeymoon, an anniversary, or a quiet weekend. Map links are searches. This guide does
        not hold a table.
      </p>
      <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="couples-retreat-house">
        {plan.label}
      </p>
      <p className="mt-1 text-sm text-[var(--uml-gold)]" data-bot="couples-retreat-sleeps">
        Published overnight count: {plan.sleeps}
      </p>
      {plan.capacity.map((line) => (
        <p key={line} className="mt-1 text-sm text-[var(--uml-muted)]">
          {line}
        </p>
      ))}

      {controlled ? null : (
        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="House">
          {COUPLES_HOUSES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={active === id}
              data-bot={`couples-house-${id}`}
              onClick={() => {
                setPicked(id);
                setNotice('');
              }}
              className={chipClass(active === id)}
            >
              {COUPLES_HOUSE_LABEL[id]}
            </button>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-1.5" role="group" aria-label="Weekend theme">
        {COUPLES_THEMES.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={current.theme === id}
            data-bot={`couples-theme-${id}`}
            onClick={() => commit({ ...current, theme: id })}
            className={chipClass(current.theme === id)}
          >
            {COUPLES_THEME_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Season">
        {COUPLES_SEASONS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={current.season === id}
            data-bot={`couples-season-${id}`}
            onClick={() => commit({ ...current, season: id })}
            className={chipClass(current.season === id)}
          >
            {COUPLES_SEASON_LABEL[id]}
          </button>
        ))}
      </div>

      <dl className="mt-5 grid gap-2 sm:grid-cols-3">
        <Fact label="Check-in" value={plan.checkIn} />
        <Fact label="Check-out" value={plan.checkOut} />
        <Fact label="Quiet hours" value={plan.quietClock} />
      </dl>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="couples-quiet">
        {plan.quietHours}
      </p>

      <PaceChart days={plan.days} />

      <div className="mt-6 grid gap-3 lg:grid-cols-3">
        {plan.days.map((day) => (
          <article
            key={day.id}
            data-bot={`couples-day-${day.index}`}
            className="couples-well rounded-3xl p-4"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">{day.kicker}</p>
            <h3 className="mt-2 font-display text-2xl text-[var(--uml-ink)]">{day.title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">{day.body}</p>
          </article>
        ))}
      </div>

      <section className="mt-6" aria-labelledby="couples-highlights-title">
        <h3 id="couples-highlights-title" className="font-display text-2xl text-[var(--uml-ink)]">
          House for this weekend
        </h3>
        <ul className="mt-3 grid gap-2">
          {plan.highlights.map((line) => (
            <li key={line} className="couples-well rounded-2xl px-3 py-3 text-sm leading-relaxed text-[var(--uml-ink)]">
              {line}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6" aria-labelledby="couples-maps-title" data-bot="couples-maps">
        <h3 id="couples-maps-title" className="font-display text-2xl text-[var(--uml-ink)]">
          Date night, overlooks, and stops
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{plan.stops[0]?.honesty}</p>
        {STOP_GROUPS.map((group) => {
          const stops = plan.stops.filter((stop) => stop.kind === group.kind);
          if (stops.length === 0) return null;
          return (
            <div key={group.kind} className="mt-4">
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">{group.label}</h4>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {stops.map((stop) => (
                  <MapLink key={stop.id} stop={stop} />
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      <p
        className="couples-well mt-5 rounded-3xl px-4 py-4 text-sm leading-relaxed text-[var(--uml-ink)]"
        data-bot="couples-sunday"
      >
        {plan.sundayNotice}
      </p>

      <section className="mt-6" aria-labelledby="couples-checklist-title">
        <h3 id="couples-checklist-title" className="font-display text-2xl text-[var(--uml-ink)]">
          Packing and touch-points
        </h3>
        <ul className="mt-3 grid gap-2" data-bot="couples-checklist">
          {plan.checklist.map((item) => (
            <CheckRow key={item.id} item={item} onToggle={() => toggle(item.id)} />
          ))}
        </ul>
      </section>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm text-[var(--uml-ink)]" htmlFor={milestoneId}>
          Milestone
          <input
            id={milestoneId}
            value={current.milestone}
            maxLength={MILESTONE_LIMIT}
            autoComplete="off"
            placeholder="Anniversary, honeymoon, or a weekend name"
            data-bot="couples-milestone"
            onChange={(event) => commit({ ...current, milestone: event.target.value })}
            className={`mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`}
          />
        </label>
        <label className="block text-sm text-[var(--uml-ink)]" htmlFor={noteId}>
          Personal note
          <textarea
            id={noteId}
            value={current.note}
            maxLength={NOTE_LIMIT}
            rows={3}
            autoComplete="off"
            placeholder="A private note for the two of you"
            data-bot="couples-note"
            onChange={(event) => commit({ ...current, note: event.target.value })}
            className={`mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`}
          />
        </label>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot="couples-copy-sheet"
          onClick={() => void copySheet()}
          className={`rounded-full bg-[var(--uml-gold)] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] ${FOCUS}`}
        >
          Copy Weekend Sheet
        </button>
        <button
          type="button"
          data-bot="couples-reset"
          onClick={resetSheet}
          className={`rounded-full border border-[var(--uml-line)] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-ink)] ${FOCUS}`}
        >
          Reset
        </button>
      </div>
      <p className="mt-3 min-h-5 text-sm text-[var(--uml-gold)]" role="status" aria-live="polite" data-bot="couples-notice">
        {notice}
      </p>
      <label className="mt-2 block text-sm text-[var(--uml-ink)]" htmlFor="couples-weekend-sheet">
        Couples' weekend escape sheet
        <textarea
          id="couples-weekend-sheet"
          ref={sheetRef}
          readOnly
          rows={14}
          value={plan.sheet}
          data-bot="couples-sheet"
          className={`mt-1 w-full rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-3 py-3 text-sm leading-relaxed text-[var(--uml-ink)] ${FOCUS}`}
        />
      </label>
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-2">
      <dt className="text-sm text-[var(--uml-muted)]">{label}</dt>
      <dd className="text-sm font-semibold text-[var(--uml-ink)]">{value}</dd>
    </div>
  );
}

function MapLink({ stop }: { stop: CouplesStop }) {
  return (
    <li>
      <a
        href={stop.url}
        data-bot={`couples-map-${stop.id}`}
        className={`block rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-3 py-3 text-sm text-[var(--uml-ink)] underline decoration-[var(--uml-gold)] underline-offset-4 ${FOCUS}`}
      >
        {stop.label}
      </a>
    </li>
  );
}

function CheckRow({ item, onToggle }: { item: CouplesCheckItem; onToggle: () => void }) {
  return (
    <li className="couples-well rounded-2xl px-3 py-3">
      <label className="flex gap-3 text-sm text-[var(--uml-ink)]">
        <input
          type="checkbox"
          checked={item.checked}
          onChange={onToggle}
          data-bot={`couples-check-${item.id}`}
          className={`mt-1 h-4 w-4 ${FOCUS}`}
        />
        <span>
          <span className="block font-semibold">{item.label}</span>
          <span className="mt-1 block leading-relaxed text-[var(--uml-muted)]">{item.detail}</span>
        </span>
      </label>
    </li>
  );
}

function PaceChart({ days }: { days: readonly CouplesDay[] }) {
  const titleId = `couples-pace-${React.useId().replace(/:/g, '')}`;
  const width = 360;
  const height = 132;
  const baseline = 104;
  const maxBar = 78;
  const title = `3-day weekend pace rhythm. ${days.map((day) => day.title).join('. ')}.`;
  const slots = days.map((day, index) => {
    const bar = Math.max(8, Math.round((day.pace / 100) * maxBar));
    const x = 28 + index * 112;
    return { day, x, bar, y: baseline - bar };
  });
  const points = slots.map((slot) => `${slot.x + 44},${slot.y}`).join(' ');

  return (
    <figure className="mt-5" data-bot="couples-pace-figure">
      <figcaption className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        3-day weekend pace
      </figcaption>
      <svg
        role="img"
        aria-labelledby={titleId}
        viewBox={`0 0 ${width} ${height}`}
        className="mt-2 h-auto w-full"
        data-bot="couples-pace-chart"
      >
        <title id={titleId}>{title}</title>
        <line x1="20" y1={baseline} x2="340" y2={baseline} stroke="var(--uml-line)" strokeWidth="1" />
        <polyline points={points} fill="none" stroke="var(--uml-gold)" strokeWidth="2" />
        {slots.map((slot) => (
          <g key={slot.day.id}>
            <rect
              x={slot.x}
              y={slot.y}
              width="88"
              height={slot.bar}
              rx="8"
              fill={slot.day.index === 2 ? 'var(--uml-glacier)' : 'var(--uml-gold)'}
            />
            <text x={slot.x + 44} y={baseline + 16} textAnchor="middle" fill="var(--uml-muted)" fontSize="11">
              {`Day ${slot.day.index}`}
            </text>
          </g>
        ))}
      </svg>
    </figure>
  );
}
