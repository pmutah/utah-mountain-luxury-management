import * as React from 'react';
import { Copy, ExternalLink, House, MapPin, Snowflake } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  SNOW_DAY_GROUPS,
  SNOW_DAY_MODES,
  SNOW_HOUSES,
  buildSnowDayPlan,
  type SnowDayGroup,
  type SnowDayMode,
} from '../lib/snow-day-companion';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const CARD_CSS = `
[data-bot="snow-day-companion-card"] {
  color: var(--uml-ink);
  background:
    linear-gradient(165deg, color-mix(in srgb, var(--uml-glacier) 22%, transparent), transparent 42%),
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 16%, transparent), transparent 180px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="snow-day-companion-card"] .snow-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="snow-day-companion-card"] .snow-lead {
  border-color: var(--uml-gold);
  box-shadow: inset 0 0 0 1px var(--uml-gold);
}
[data-bot="snow-day-companion-card"] button:focus-visible,
[data-bot="snow-day-companion-card"] a:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="snow-day-companion-card"] button {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="snow-day-companion-card"] button {
    transition: none !important;
  }
}
`;

function pillStyle(on: boolean): { background: string; color: string; borderColor: string } {
  if (on) return { background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)', borderColor: 'var(--uml-gold)' };
  return { background: 'transparent', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' };
}

export function SnowDayCompanionCard({ house }: { house?: HouseId }) {
  const [picked, setPicked] = React.useState<HouseId>(house ?? 'river');
  const [mode, setMode] = React.useState<SnowDayMode>('stay-in');
  const [group, setGroup] = React.useState<SnowDayGroup>('families-with-kids');
  const [copyNote, setCopyNote] = React.useState('');
  const [seenHouse, setSeenHouse] = React.useState(house);

  if (house !== seenHouse) {
    setSeenHouse(house);
    if (house) setPicked(house);
    setCopyNote('');
  }

  const active = house ?? picked;
  const plan = React.useMemo(
    () => buildSnowDayPlan({ house: active, mode, group }),
    [active, group, mode],
  );

  React.useEffect(() => {
    if (!copyNote) return;
    const id = window.setTimeout(() => setCopyNote(''), 2200);
    return () => window.clearTimeout(id);
  }, [copyNote]);

  function chooseHouse(next: HouseId) {
    setPicked(next);
    setCopyNote('');
  }

  function chooseMode(next: SnowDayMode) {
    setMode(next);
    setCopyNote('');
  }

  function chooseGroup(next: SnowDayGroup) {
    setGroup(next);
    setCopyNote('');
  }

  function copyPlan() {
    const clipboard = navigator.clipboard;
    if (!clipboard?.writeText) {
      setCopyNote('Copy is unavailable in this browser. The backup plan is open below.');
      return;
    }
    void clipboard.writeText(plan.card).then(
      () => setCopyNote('Copied'),
      () => setCopyNote('Copy failed. Select the backup plan below.'),
    );
  }

  return (
    <section
      className="rounded-3xl p-5 sm:p-7"
      data-bot="snow-day-companion-card"
      data-themes="alpine-pine fresh-snow"
      data-house={active}
      data-mode={mode}
      data-group={group}
      aria-label="Storm-day backup plan"
    >
      <style>{CARD_CSS}</style>
      <p className="uml-kicker flex items-center gap-2">
        <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
        Snowed-in companion
      </p>
      <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)]">Storm day at {plan.houseName}</h2>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">{plan.groupNote}</p>

      {house ? null : (
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
          {SNOW_HOUSES.map((item) => (
            <button
              key={item.id}
              type="button"
              data-bot={`snow-day-house-${item.id}`}
              aria-pressed={active === item.id}
              onClick={() => chooseHouse(item.id)}
              className="rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.14em]"
              style={pillStyle(active === item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      <div className="mt-4 grid gap-2 sm:grid-cols-2" role="group" aria-label="Storm-day mode">
        {SNOW_DAY_MODES.map((item) => {
          const on = mode === item.id;
          const Icon = item.id === 'stay-in' ? House : MapPin;
          return (
            <button
              key={item.id}
              type="button"
              data-bot={`snow-day-mode-${item.id}`}
              aria-pressed={on}
              onClick={() => chooseMode(item.id)}
              className="rounded-2xl border p-3 text-left"
              style={pillStyle(on)}
            >
              <span className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em]">
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </span>
              <span className="mt-1 block text-sm leading-relaxed" style={{ color: on ? 'inherit' : 'var(--uml-muted)' }}>
                {item.detail}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Group mix">
        {SNOW_DAY_GROUPS.map((item) => (
          <button
            key={item.id}
            type="button"
            data-bot={`snow-day-group-${item.id}`}
            aria-pressed={group === item.id}
            onClick={() => chooseGroup(item.id)}
            className="rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.14em]"
            style={pillStyle(group === item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <p className="snow-well mt-5 rounded-2xl px-4 py-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="snow-day-udot">
        {plan.safetyNote}
      </p>
      <a
        href={plan.udotHref}
        target="_blank"
        rel="noreferrer"
        data-bot="snow-day-udot-link"
        className="mt-3 inline-flex items-center gap-1 text-xs text-[var(--uml-gold)] underline"
      >
        {plan.udotTitle}
        <ExternalLink className="h-3 w-3" aria-hidden="true" />
      </a>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">{plan.drivingLine}</p>

      {mode === 'valley-indoor' ? (
        <p className="snow-well mt-4 rounded-2xl px-4 py-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="snow-day-sunday">
          {plan.outings[0]?.sundayNote}
        </p>
      ) : null}

      {mode === 'stay-in' ? (
        <ol className="mt-5 grid gap-3" data-bot="snow-day-blocks">
          {plan.blocks.map((block) => (
            <li key={block.id}>
              <article
                className={`rounded-2xl border p-4 ${block.lead ? 'snow-lead' : 'border-[var(--uml-line)]'}`}
                style={{ background: 'var(--uml-surface-2)' }}
                data-bot={`snow-day-block-${block.id}`}
                data-place={block.place}
                data-lead={block.lead ? 'true' : 'false'}
              >
                <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
                  {block.place === 'property' ? 'On the property' : 'Indoors'}
                  {block.lead ? <span className="text-[var(--uml-gold)]"> · Leads the day</span> : null}
                </p>
                <h3 className="mt-2 font-display text-2xl text-[var(--uml-ink)]">{block.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{block.detail}</p>
                <p className="mt-3 text-xs leading-relaxed text-[var(--uml-ink)]">From the house: {block.source}</p>
              </article>
            </li>
          ))}
        </ol>
      ) : (
        <ol className="mt-5 grid gap-3" data-bot="snow-day-outings">
          {plan.outings.map((outing) => (
            <li key={outing.id}>
              <article
                className="rounded-2xl border border-[var(--uml-line)] p-4"
                style={{ background: 'var(--uml-surface-2)' }}
                data-bot={`snow-day-outing-${outing.id}`}
              >
                <h3 className="font-display text-2xl text-[var(--uml-ink)]">{outing.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{outing.detail}</p>
                <p className="mt-3 text-xs leading-relaxed text-[var(--uml-ink)]">Published: {outing.source}</p>
                <a
                  href={outing.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  data-bot={`snow-day-maps-${outing.id}`}
                  className="mt-3 inline-flex items-center gap-1 text-xs text-[var(--uml-gold)] underline"
                >
                  Google Maps
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </article>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          data-bot="snow-day-copy"
          onClick={copyPlan}
          className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs uppercase tracking-[0.14em]"
          style={{ background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)' }}
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy Backup Plan
        </button>
        <p className="text-sm text-[var(--uml-muted)]" data-bot="snow-day-copy-note" aria-live="polite">
          {copyNote}
        </p>
      </div>
      <pre
        className="snow-well mt-4 overflow-x-auto rounded-2xl p-4 text-sm leading-relaxed text-[var(--uml-ink)]"
        data-bot="snow-day-plan"
        style={{ whiteSpace: 'pre-wrap' }}
      >
        {plan.card}
      </pre>
    </section>
  );
}
