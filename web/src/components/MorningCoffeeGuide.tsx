import * as React from 'react';
import { Copy } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  CAPTAIN_LIMIT,
  DRINK_COUNT_FIELDS,
  DRINK_COUNT_LABEL,
  DRINK_COUNT_MAX,
  MORNING_HOUSES,
  MORNING_HOUSE_LABEL,
  MORNING_PLAN_LABEL,
  MORNING_PLANS,
  MORNING_SEASON_LABEL,
  MORNING_SEASONS,
  NOTE_LIMIT,
  createMorningCoffee,
  isMorningHouse,
  loadMorningCoffee,
  planMorningCoffee,
  resetMorningCoffee,
  saveMorningCoffee,
  type DrinkCountField,
  type DrinkMixSegment,
  type MorningCoffeeDraft,
  type MorningHouse,
} from '../lib/morning-coffee';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const GUIDE_CSS = `
[data-bot="morning-coffee-guide"] {
  color: var(--uml-ink);
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 14%, transparent), transparent 220px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="morning-coffee-guide"] .morning-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="morning-coffee-guide"] :is(a, button, input, textarea):focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="morning-coffee-guide"] :is(a, button, input, textarea) {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="morning-coffee-guide"] *,
  [data-bot="morning-coffee-guide"] *::before,
  [data-bot="morning-coffee-guide"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';

export type MorningCoffeeGuideProps = {
  house?: HouseId | 'together';
  month?: number;
};

function chipClass(active: boolean): string {
  if (active) {
    return `rounded-full bg-[var(--uml-gold)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--uml-gold-ink)] ${FOCUS}`;
  }
  return `rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)] ${FOCUS}`;
}

export function MorningCoffeeGuide({ house, month }: MorningCoffeeGuideProps) {
  const controlled = isMorningHouse(house);
  const [picked, setPicked] = React.useState<MorningHouse>(isMorningHouse(house) ? house : 'river');
  const active: MorningHouse = isMorningHouse(house) ? house : picked;
  const [draft, setDraft] = React.useState<MorningCoffeeDraft>(() => createMorningCoffee({ house: active, month }));
  const [ready, setReady] = React.useState<MorningHouse | null>(null);
  const [notice, setNotice] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    const loaded = loadMorningCoffee(window.localStorage, active, month);
    setDraft(loaded.saved ? loaded.draft : createMorningCoffee({ house: active, month }));
    setReady(active);
  }, [active, month]);

  React.useEffect(() => {
    if (ready !== active || draft.house !== active) return;
    saveMorningCoffee(window.localStorage, draft);
  }, [active, draft, ready]);

  const current = draft.house === active ? draft : createMorningCoffee({ house: active, month });
  const plan = planMorningCoffee(current);

  function commit(next: MorningCoffeeDraft) {
    setDraft(createMorningCoffee(next));
    setNotice('');
  }

  function setCount(field: DrinkCountField, value: number) {
    commit({ ...current, counts: { ...current.counts, [field]: value } });
  }

  async function copySheet() {
    const node = sheetRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(plan.sheet);
      setNotice('Copied the Morning Coffee and Bakery Captain Sheet.');
    } catch {
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The sheet is selected in the box.');
    }
  }

  function resetSheet() {
    setDraft(resetMorningCoffee(window.localStorage, active, month));
    setNotice('Morning sheet reset.');
  }

  return (
    <section
      data-bot="morning-coffee-guide"
      data-themes="alpine-pine fresh-snow"
      data-house={plan.house}
      data-plan={plan.morningPlan}
      data-season={plan.season}
      data-month={month ?? ''}
      data-sleeps={plan.sleeps}
      data-sunday={plan.sundayMorning ? 'yes' : 'no'}
      className="rounded-[28px] p-5 text-[var(--uml-ink)] sm:p-7"
      aria-labelledby="morning-coffee-title"
    >
      <style>{GUIDE_CSS}</style>
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">Morning coffee</p>
      <h2 id="morning-coffee-title" className="mt-2 font-display text-4xl text-[var(--uml-ink)]">
        Utah Mountain morning coffee
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
        A captain sheet for the first pot, the pastry count, and a corridor map search. The group brews and shops.
        This guide does not place an order.
      </p>
      <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="morning-coffee-house">
        {plan.label}
      </p>
      <p className="mt-1 text-sm text-[var(--uml-gold)]" data-bot="morning-coffee-sleeps">
        Published overnight count: {plan.sleeps}
      </p>

      {controlled ? null : (
        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="House">
          {MORNING_HOUSES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={active === id}
              data-bot={`morning-house-${id}`}
              onClick={() => {
                setPicked(id);
                setNotice('');
              }}
              className={chipClass(active === id)}
            >
              {MORNING_HOUSE_LABEL[id]}
            </button>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-1.5" role="group" aria-label="Morning pace">
        {MORNING_PLANS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={current.morningPlan === id}
            data-bot={`morning-plan-${id}`}
            onClick={() => commit({ ...current, morningPlan: id })}
            className={chipClass(current.morningPlan === id)}
          >
            {MORNING_PLAN_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Season">
        {MORNING_SEASONS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={current.season === id}
            data-bot={`morning-season-${id}`}
            onClick={() => commit({ ...current, season: id })}
            className={chipClass(current.season === id)}
          >
            {MORNING_SEASON_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-bot="morning-coffee-counts">
        {DRINK_COUNT_FIELDS.map((field) => (
          <CountStepper
            key={field}
            field={field}
            value={current.counts[field]}
            onChange={(value) => setCount(field, value)}
          />
        ))}
      </div>

      <DrinkMixBar segments={plan.segments} />

      <article className="morning-well mt-5 rounded-[24px] p-4 sm:p-5" data-bot="morning-coffee-setup">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">House-true morning setup</h3>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{plan.planCue}</p>
        <ul className="mt-4 grid gap-3">
          {plan.stationPieces.map((piece) => (
            <li key={piece.id} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-3">
              <p className="text-sm font-semibold text-[var(--uml-ink)]">{piece.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">{piece.detail}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm leading-relaxed text-[var(--uml-ink)]">{plan.pacing}</p>
        {plan.secondaryTip ? (
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="morning-coffee-secondary">
            {plan.secondaryTip}
          </p>
        ) : null}
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="morning-coffee-quiet">
          {plan.quietReminder}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{plan.seasonCue}</p>
      </article>

      <article className="morning-well mt-4 rounded-[24px] p-4 sm:p-5" data-bot="morning-coffee-quantities">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Quantity estimator</h3>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">
          Counts only. A cup of grounds is about eight mugs. Pastry dozens round up from the headcount. Nothing here is a
          price.
        </p>
        <dl className="mt-4 grid gap-2 sm:grid-cols-2">
          <Quantity label="Cups of ground coffee" value={plan.supplies.groundCoffeeCups} />
          <Quantity label="Tea bags" value={plan.supplies.teaBags} />
          <Quantity label="Cocoa packets" value={plan.supplies.cocoaPackets} />
          <Quantity label="Milk cartons" value={plan.supplies.milkCartons} />
          <Quantity label="Creamer cartons" value={plan.supplies.creamerCartons} />
          <Quantity label="Pastry dozens" value={plan.supplies.pastryDozens} />
          <Quantity label="Craft soda, one each" value={plan.supplies.craftSodaEach} />
          <Quantity label="Brew batches" value={plan.supplies.brewBatches} />
        </dl>
      </article>

      <p
        className="mt-4 rounded-2xl border border-[var(--uml-line)] bg-[color-mix(in_srgb,var(--uml-gold)_16%,var(--uml-card))] px-4 py-3 text-sm leading-relaxed text-[var(--uml-ink)]"
        data-bot="morning-coffee-sunday"
      >
        {plan.sundayNotice}
      </p>

      <div className="mt-4" data-bot="morning-coffee-stops">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Corridor map searches</h3>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{plan.corridorIntro}</p>
        <div className="mt-4 grid gap-3">
          {plan.stops.map((stop) => (
            <article key={stop.id} className="morning-well rounded-[24px] p-4" data-bot={`morning-stop-${stop.id}`}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">{stop.corridor}</p>
              <h4 className="mt-1 text-lg text-[var(--uml-ink)]">{stop.label}</h4>
              <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{stop.honesty}</p>
              <a
                href={stop.url}
                target="_blank"
                rel="noreferrer"
                data-bot={`morning-stop-link-${stop.id}`}
                className={`mt-3 inline-flex rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--uml-ink)] ${FOCUS}`}
              >
                Open map search
              </a>
            </article>
          ))}
        </div>
      </div>

      <div className="morning-well mt-5 rounded-[24px] p-4 sm:p-5" data-bot="morning-coffee-captain">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Morning captain</h3>
        <label className="mt-4 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="morning-captain-name">
          Captain name
        </label>
        <input
          id="morning-captain-name"
          data-bot="morning-captain-name"
          value={current.captainName}
          maxLength={CAPTAIN_LIMIT}
          autoComplete="off"
          onChange={(event) => commit({ ...current, captainName: event.target.value })}
          className={`mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`}
        />
        <label className="mt-4 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="morning-captain-note">
          Note
        </label>
        <textarea
          id="morning-captain-note"
          data-bot="morning-captain-note"
          value={current.customNote}
          maxLength={NOTE_LIMIT}
          rows={3}
          onChange={(event) => commit({ ...current, customNote: event.target.value })}
          className={`mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`}
        />
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="morning-coffee-copy"
            onClick={() => void copySheet()}
            className={`inline-flex items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)] ${FOCUS}`}
          >
            <Copy className="h-4 w-4" aria-hidden />
            Copy Morning Sheet
          </button>
          <button
            type="button"
            data-bot="morning-coffee-reset"
            onClick={resetSheet}
            className={`rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`}
          >
            Reset
          </button>
        </div>
        {notice ? (
          <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="morning-coffee-notice" aria-live="polite">
            {notice}
          </p>
        ) : null}
        <h3 className="mt-6 font-display text-2xl text-[var(--uml-ink)]">Morning Coffee & Bakery Captain Sheet</h3>
        <textarea
          ref={sheetRef}
          readOnly
          value={plan.sheet}
          rows={14}
          data-bot="morning-coffee-sheet"
          aria-label="Morning Coffee and Bakery Captain Sheet"
          className={`mt-3 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 text-xs leading-relaxed text-[var(--uml-ink)] ${FOCUS}`}
        />
      </div>
    </section>
  );
}

function CountStepper({
  field,
  value,
  onChange,
}: {
  field: DrinkCountField;
  value: number;
  onChange: (value: number) => void;
}) {
  const label = DRINK_COUNT_LABEL[field];
  return (
    <div className="morning-well rounded-2xl p-3" data-bot={`morning-count-${field}`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]">{label}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          disabled={value <= 0}
          onClick={() => onChange(value - 1)}
          className={`h-11 w-11 rounded-full border border-[var(--uml-line)] text-lg text-[var(--uml-ink)] disabled:opacity-40 ${FOCUS}`}
        >
          −
        </button>
        <span className="min-w-8 text-center text-lg text-[var(--uml-ink)]" data-bot={`morning-count-value-${field}`}>
          {value}
        </span>
        <button
          type="button"
          aria-label={`Increase ${label}`}
          disabled={value >= DRINK_COUNT_MAX}
          onClick={() => onChange(value + 1)}
          className={`h-11 w-11 rounded-full border border-[var(--uml-line)] text-lg text-[var(--uml-ink)] disabled:opacity-40 ${FOCUS}`}
        >
          +
        </button>
      </div>
    </div>
  );
}

function Quantity({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-2">
      <dt className="text-sm text-[var(--uml-muted)]">{label}</dt>
      <dd className="text-sm font-semibold text-[var(--uml-ink)]">{value}</dd>
    </div>
  );
}

function DrinkMixBar({ segments }: { segments: readonly DrinkMixSegment[] }) {
  const rawId = React.useId().replace(/:/g, '');
  const titleId = `morning-mix-title-${rawId}`;
  const clipId = `morning-mix-clip-${rawId}`;
  const total = segments.reduce((sum, segment) => sum + segment.count, 0);
  const title =
    total === 0
      ? 'Drink mix breakdown. No drinks counted yet.'
      : `Drink mix breakdown. ${segments.map((segment) => `${segment.count} ${segment.label}`).join(', ')}.`;
  const active = segments.filter((segment) => segment.count > 0);
  const gap = active.length > 1 ? 2 : 0;
  const usable = 400 - gap * Math.max(0, active.length - 1);
  let cursor = 0;
  const bars = active.map((segment) => {
    const width = (segment.count / total) * usable;
    const bar = { ...segment, x: cursor, width };
    cursor += width + gap;
    return bar;
  });

  return (
    <figure className="mt-5" data-bot="morning-coffee-mix-figure">
      <figcaption className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        Drink mix
      </figcaption>
      <svg
        role="img"
        aria-labelledby={titleId}
        viewBox="0 0 400 28"
        className="mt-2 h-7 w-full"
        data-bot="morning-coffee-mix"
      >
        <title id={titleId}>{title}</title>
        <clipPath id={clipId}>
          <rect width="400" height="28" rx="14" />
        </clipPath>
        <g clipPath={`url(#${clipId})`}>
          <rect width="400" height="28" fill="var(--uml-surface-2)" />
          {total === 0 ? (
            <>
              <rect width="200" height="28" fill="var(--uml-gold)" opacity="0.4" />
              <rect x="200" width="200" height="28" fill="var(--uml-glacier)" opacity="0.4" />
            </>
          ) : (
            bars.map((bar) => (
              <rect
                key={bar.id}
                x={bar.x}
                y="0"
                width={bar.width}
                height="28"
                fill={bar.tone === 'gold' ? 'var(--uml-gold)' : 'var(--uml-glacier)'}
              />
            ))
          )}
        </g>
      </svg>
      <ul className="mt-2 flex flex-wrap gap-3 text-xs text-[var(--uml-muted)]">
        <li className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--uml-gold)]" aria-hidden />
          Regular coffee and cocoa
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--uml-glacier)]" aria-hidden />
          Decaf, tea, and craft soda
        </li>
      </ul>
    </figure>
  );
}
