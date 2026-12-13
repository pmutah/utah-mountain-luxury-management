import * as React from 'react';
import { Copy } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  CAPTAIN_LIMIT,
  GRILL_CHECKS,
  GRILL_HOUSE_LABEL,
  GRILL_HOUSES,
  GRILL_MENU_LABEL,
  GRILL_MENUS,
  GRILL_ROLE_LABEL,
  GRILL_ROLES,
  GRILL_SHEET_HEADING,
  NOTE_LIMIT,
  createBackyardGrill,
  isGrillHouse,
  loadBackyardGrill,
  planBackyardGrill,
  resetBackyardGrill,
  saveBackyardGrill,
  type BackyardGrillDraft,
  type GrillHouse,
  type GrillRoleId,
  type PlateSegment,
} from '../lib/backyard-grill';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const PLANNER_CSS = `
[data-bot="backyard-grill-planner"] {
  color: var(--uml-ink);
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 16%, transparent), transparent 180px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="backyard-grill-planner"] .grill-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="backyard-grill-planner"] input[type="checkbox"] {
  accent-color: var(--uml-gold);
}
[data-bot="backyard-grill-planner"] :is(a, button, input, textarea):focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="backyard-grill-planner"] :is(a, button, input, textarea) {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="backyard-grill-planner"] *,
  [data-bot="backyard-grill-planner"] *::before,
  [data-bot="backyard-grill-planner"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';

export type BackyardGrillPlannerProps = { house?: HouseId | 'together' };

function chipClass(active: boolean): string {
  if (active) {
    return `rounded-full bg-[var(--uml-gold)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] ${FOCUS}`;
  }
  return `rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)] ${FOCUS}`;
}

export function BackyardGrillPlanner({ house }: BackyardGrillPlannerProps) {
  const controlled = isGrillHouse(house);
  const [picked, setPicked] = React.useState<GrillHouse>(isGrillHouse(house) ? house : 'river');
  const active: GrillHouse = isGrillHouse(house) ? house : picked;
  const [draft, setDraft] = React.useState<BackyardGrillDraft>(() => createBackyardGrill({ house: active }));
  const [ready, setReady] = React.useState<GrillHouse | null>(null);
  const [notice, setNotice] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const rawId = React.useId().replace(/:/g, '');

  React.useEffect(() => {
    const loaded = loadBackyardGrill(window.localStorage, active);
    setDraft(loaded.saved ? loaded.draft : createBackyardGrill({ house: active }));
    setReady(active);
  }, [active]);

  React.useEffect(() => {
    if (ready !== active || draft.house !== active) return;
    saveBackyardGrill(window.localStorage, draft);
  }, [active, draft, ready]);

  const current = draft.house === active ? draft : createBackyardGrill({ house: active });
  const plan = planBackyardGrill(current);

  function commit(next: BackyardGrillDraft) {
    setDraft(createBackyardGrill({ ...next, house: active }));
    setNotice('');
  }

  async function copySheet() {
    const node = sheetRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(plan.sheet);
      setNotice('Copied the Backyard Cookout Captain Sheet.');
    } catch {
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The sheet is selected in the box.');
    }
  }

  function resetSheet() {
    setDraft(resetBackyardGrill(window.localStorage, active));
    setNotice('Cookout sheet reset.');
  }

  const quantities: { label: string; value: number }[] = [
    { label: 'Buns or tortillas', value: plan.supplies.bunsOrTortillas },
    { label: 'Main portions', value: plan.supplies.mainPortions },
    { label: 'Foil sheets', value: plan.supplies.foilSheets },
    { label: 'Tongs', value: plan.supplies.tongs },
    { label: 'Skewers', value: plan.supplies.skewers },
    { label: 'Ice bags', value: plan.supplies.iceBags },
    { label: 'Propane or fuel checks', value: plan.supplies.fuelChecks },
    { label: 'Side-dish trays', value: plan.supplies.sideDishTrays },
  ];

  return (
    <section
      data-bot="backyard-grill-planner"
      data-themes="alpine-pine fresh-snow"
      data-house={plan.house}
      data-menu={plan.menu}
      data-sleeps={plan.sleeps}
      data-over={plan.overOvernight ? 'yes' : 'no'}
      className="rounded-[28px] p-5 text-[var(--uml-ink)] sm:p-7"
      aria-labelledby={`${rawId}-title`}
    >
      <style>{PLANNER_CSS}</style>
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">Canyon cookout</p>
      <h2 id={`${rawId}-title`} className="mt-2 font-display text-4xl text-[var(--uml-ink)]">
        Utah Mountain backyard grill
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
        A fire-safe captain sheet for the grill, the side dishes, and the valve check. The group cooks. This planner does
        not place an order.
      </p>
      <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="backyard-grill-house">
        {plan.label}
      </p>
      <p className="mt-1 text-sm text-[var(--uml-gold)]" data-bot="backyard-grill-sleeps">
        Published overnight count: {plan.sleeps}
      </p>

      {controlled ? null : (
        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="House">
          {GRILL_HOUSES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={active === id}
              data-bot={`backyard-grill-house-${id}`}
              onClick={() => {
                setPicked(id);
                setNotice('');
              }}
              className={chipClass(active === id)}
            >
              {GRILL_HOUSE_LABEL[id]}
            </button>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-1.5" role="group" aria-label="Cookout menu">
        {GRILL_MENUS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={current.menu === id}
            data-bot={`backyard-grill-menu-${id}`}
            onClick={() => commit({ ...current, menu: id })}
            className={chipClass(current.menu === id)}
          >
            {GRILL_MENU_LABEL[id]}
          </button>
        ))}
      </div>
      {plan.menuCue ? (
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="backyard-grill-menu-cue">
          {plan.menuCue}
        </p>
      ) : null}

      <div className="mt-5 grid gap-3 sm:grid-cols-2" data-bot="backyard-grill-headcount" role="group" aria-label="Cookout headcount">
        <CountStepper
          id={`${rawId}-adults`}
          field="adults"
          label="Adults"
          value={current.adults}
          max={plan.sleeps}
          onChange={(value) => commit({ ...current, adults: value })}
        />
        <CountStepper
          id={`${rawId}-kids`}
          field="kids"
          label="Kids"
          value={current.kids}
          max={plan.sleeps}
          onChange={(value) => commit({ ...current, kids: value })}
        />
      </div>
      <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="backyard-grill-headcount-total">
        {plan.headcount} eating
      </p>
      <p
        className={
          plan.overOvernight
            ? 'mt-3 rounded-2xl border border-[var(--uml-line)] bg-[color-mix(in_srgb,var(--uml-gold)_16%,var(--uml-card))] px-4 py-3 text-sm leading-relaxed text-[var(--uml-ink)]'
            : 'mt-3 text-sm leading-relaxed text-[var(--uml-muted)]'
        }
        data-bot="backyard-grill-over"
        role="status"
      >
        {plan.overnightNote}
      </p>

      <PlateChart
        segments={plan.segments}
        ready={plan.readiness.ready}
        open={plan.readiness.open}
        titleId={`${rawId}-chart-title`}
      />

      <article className="grill-well mt-5 rounded-[24px] p-4 sm:p-5" data-bot="backyard-grill-staging">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Patio, yard, and fire safety</h3>
        {plan.stagingIntro ? <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{plan.stagingIntro}</p> : null}
        <ul className="mt-4 grid gap-3">
          {plan.staging.map((piece) => (
            <li key={piece.id} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-3">
              <p className="text-sm font-semibold text-[var(--uml-ink)]">{piece.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">{piece.detail}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="backyard-grill-fire">
          {plan.fireSafety}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="backyard-grill-quiet">
          {plan.quietReminder}
        </p>
      </article>

      <article className="grill-well mt-4 rounded-[24px] p-4 sm:p-5" data-bot="backyard-grill-quantities">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Quantity estimator</h3>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">
          Counts only. Buns, tortillas, mains, foil, tongs, skewers, ice bags, a propane or fuel check, and side-dish
          trays. No prices.
        </p>
        <dl className="mt-4 grid gap-2 sm:grid-cols-2">
          {quantities.map((row) => (
            <Quantity key={row.label} label={row.label} value={row.value} />
          ))}
        </dl>
      </article>

      <div className="mt-4" data-bot="backyard-grill-maps">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Valley grocery and butcher searches</h3>
        {plan.groceryIntro ? <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{plan.groceryIntro}</p> : null}
        <div className="mt-4 grid gap-3">
          {plan.stops.map((stop) => (
            <article key={stop.id} className="grill-well rounded-[24px] p-4" data-bot={`backyard-grill-stop-${stop.id}`}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">{stop.corridor}</p>
              <h4 className="mt-1 text-lg text-[var(--uml-ink)]">{stop.label}</h4>
              <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{stop.honesty}</p>
              <a
                href={stop.url}
                target="_blank"
                rel="noreferrer"
                data-bot={`backyard-grill-stop-link-${stop.id}`}
                className={`mt-3 inline-flex rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-ink)] ${FOCUS}`}
              >
                Open map search
              </a>
            </article>
          ))}
        </div>
        <p
          className="mt-4 rounded-2xl border border-[var(--uml-line)] bg-[color-mix(in_srgb,var(--uml-gold)_16%,var(--uml-card))] px-4 py-3 text-sm leading-relaxed text-[var(--uml-ink)]"
          data-bot="backyard-grill-sunday"
        >
          {plan.sundayNotice}
        </p>
      </div>

      <div className="grill-well mt-5 rounded-[24px] p-4 sm:p-5" data-bot="backyard-grill-roles">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Cookout role and side-dish captains</h3>
        <div className="mt-4 grid gap-3">
          {GRILL_ROLES.map((id) => (
            <RoleRow
              key={id}
              id={id}
              fieldId={`${rawId}-role-${id}`}
              label={GRILL_ROLE_LABEL[id]}
              name={current.roles[id].name}
              ready={current.roles[id].ready}
              onName={(value) =>
                commit({
                  ...current,
                  roles: { ...current.roles, [id]: { ...current.roles[id], name: value } },
                })
              }
              onReady={(value) =>
                commit({
                  ...current,
                  roles: { ...current.roles, [id]: { ...current.roles[id], ready: value } },
                })
              }
            />
          ))}
        </div>
      </div>

      <div className="grill-well mt-4 rounded-[24px] p-4 sm:p-5" data-bot="backyard-grill-checks">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Pre-grill and post-grill safety</h3>
        {plan.checklistIntro ? <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{plan.checklistIntro}</p> : null}
        <div className="mt-4 grid gap-2">
          {GRILL_CHECKS.map((id) => {
            const check = plan.checks.find((row) => row.id === id);
            return (
              <label
                key={id}
                className="flex items-start gap-3 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-3 text-sm text-[var(--uml-ink)]"
                data-bot={`backyard-grill-check-${id}`}
              >
                <input
                  type="checkbox"
                  className={`mt-0.5 h-4 w-4 ${FOCUS}`}
                  checked={current.checks[id]}
                  onChange={(event) => commit({ ...current, checks: { ...current.checks, [id]: event.target.checked } })}
                />
                <span>{check?.label ?? id}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="grill-well mt-5 rounded-[24px] p-4 sm:p-5" data-bot="backyard-grill-sheet-panel">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="backyard-grill-copy"
            onClick={() => void copySheet()}
            className={`inline-flex items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)] ${FOCUS}`}
          >
            <Copy className="h-4 w-4" aria-hidden />
            Copy Cookout Sheet
          </button>
          <button
            type="button"
            data-bot="backyard-grill-reset"
            onClick={resetSheet}
            className={`rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`}
          >
            Reset
          </button>
        </div>
        {notice ? (
          <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="backyard-grill-notice" aria-live="polite">
            {notice}
          </p>
        ) : null}
        <h3 className="mt-6 font-display text-2xl text-[var(--uml-ink)]">{GRILL_SHEET_HEADING}</h3>
        <label className="mt-3 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor={`${rawId}-note`}>
          Note
        </label>
        <textarea
          id={`${rawId}-note`}
          data-bot="backyard-grill-note"
          value={current.note}
          maxLength={NOTE_LIMIT}
          rows={3}
          onChange={(event) => commit({ ...current, note: event.target.value })}
          className={`mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`}
        />
        <textarea
          ref={sheetRef}
          readOnly
          value={plan.sheet}
          rows={16}
          data-bot="backyard-grill-sheet"
          aria-label={GRILL_SHEET_HEADING}
          className={`mt-4 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 text-xs leading-relaxed text-[var(--uml-ink)] ${FOCUS}`}
        />
      </div>
    </section>
  );
}

function CountStepper({
  id,
  field,
  label,
  value,
  max,
  onChange,
}: {
  id: string;
  field: 'adults' | 'kids';
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="grill-well rounded-2xl p-3" data-bot={`backyard-grill-${field}`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" id={id}>
        {label}
      </p>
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
        <span className="min-w-8 text-center text-lg text-[var(--uml-ink)]" data-bot={`backyard-grill-${field}-value`}>
          {value}
        </span>
        <button
          type="button"
          aria-label={`Increase ${label}`}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
          className={`h-11 w-11 rounded-full border border-[var(--uml-line)] text-lg text-[var(--uml-ink)] disabled:opacity-40 ${FOCUS}`}
        >
          +
        </button>
      </div>
    </div>
  );
}

function RoleRow({
  id,
  fieldId,
  label,
  name,
  ready,
  onName,
  onReady,
}: {
  id: GrillRoleId;
  fieldId: string;
  label: string;
  name: string;
  ready: boolean;
  onName: (value: string) => void;
  onReady: (value: boolean) => void;
}) {
  return (
    <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-3" data-bot={`backyard-grill-role-${id}`}>
      <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor={fieldId}>
        {label}
      </label>
      <input
        id={fieldId}
        data-bot={`backyard-grill-role-name-${id}`}
        value={name}
        maxLength={CAPTAIN_LIMIT}
        autoComplete="off"
        onChange={(event) => onName(event.target.value)}
        className={`mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`}
      />
      <label className="mt-3 flex items-center gap-2 text-sm text-[var(--uml-ink)]">
        <input
          type="checkbox"
          className={`h-4 w-4 ${FOCUS}`}
          checked={ready}
          data-bot={`backyard-grill-role-ready-${id}`}
          onChange={(event) => onReady(event.target.checked)}
        />
        Ready
      </label>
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

function PlateChart({
  segments,
  ready,
  open,
  titleId,
}: {
  segments: readonly PlateSegment[];
  ready: number;
  open: number;
  titleId: string;
}) {
  const clipPlate = `${titleId}-plate`;
  const clipReady = `${titleId}-ready`;
  const span = 400;
  const plateTotal = segments.reduce((sum, segment) => sum + segment.count, 0);
  const readyTotal = ready + open;
  const title =
    plateTotal === 0
      ? `Cookout readiness and plate mix. No plates counted yet. ${ready} of ${readyTotal} captain and safety steps are ready.`
      : `Cookout readiness and plate mix. ${segments.map((segment) => `${segment.count} ${segment.label}`).join(', ')}. ${ready} of ${readyTotal} captain and safety steps are ready.`;
  const active = segments.filter((segment) => segment.count > 0);
  const gap = active.length > 1 ? 2 : 0;
  const usable = span - gap * Math.max(0, active.length - 1);
  let cursor = 0;
  const bars = active.map((segment) => {
    const width = (segment.count / plateTotal) * usable;
    const bar = { ...segment, x: cursor, width };
    cursor += width + gap;
    return bar;
  });
  const readyWidth = readyTotal === 0 ? 0 : (ready / readyTotal) * span;

  return (
    <figure className="mt-5" data-bot="backyard-grill-chart-figure">
      <figcaption className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        Cookout readiness and plate mix
      </figcaption>
      <svg
        role="img"
        aria-labelledby={titleId}
        viewBox={`0 0 ${span} 68`}
        className="mt-2 h-16 w-full"
        data-bot="backyard-grill-chart"
      >
        <title id={titleId}>{title}</title>
        <clipPath id={clipPlate}>
          <rect width={span} height="26" rx="13" />
        </clipPath>
        <clipPath id={clipReady}>
          <rect y="40" width={span} height="26" rx="13" />
        </clipPath>
        <g clipPath={`url(#${clipPlate})`}>
          <rect width={span} height="26" fill="var(--uml-surface-2)" />
          {plateTotal === 0 ? (
            <>
              <rect width={span / 2} height="26" fill="var(--uml-gold)" opacity="0.45" />
              <rect x={span / 2} width={span / 2} height="26" fill="var(--uml-glacier)" opacity="0.45" />
            </>
          ) : (
            bars.map((bar) => (
              <rect
                key={bar.id}
                x={bar.x}
                y="0"
                width={bar.width}
                height="26"
                fill={bar.tone === 'gold' ? 'var(--uml-gold)' : 'var(--uml-glacier)'}
              />
            ))
          )}
        </g>
        <g clipPath={`url(#${clipReady})`}>
          <rect y="40" width={span} height="26" fill="var(--uml-surface-2)" />
          <rect y="40" width={readyWidth} height="26" fill="var(--uml-gold)" />
          <rect y="40" x={readyWidth} width={span - readyWidth} height="26" fill="var(--uml-glacier)" />
        </g>
      </svg>
      <ul className="mt-2 flex flex-wrap gap-3 text-xs text-[var(--uml-muted)]">
        <li className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--uml-gold)]" aria-hidden />
          Adult plates and ready steps
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--uml-glacier)]" aria-hidden />
          Kid plates and open steps
        </li>
      </ul>
    </figure>
  );
}
