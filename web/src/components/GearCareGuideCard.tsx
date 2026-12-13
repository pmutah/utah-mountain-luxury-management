import * as React from 'react';
import { Bike, Check, Copy, ExternalLink, Fish, RotateCcw, Snowflake, Waves } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  GEAR_HOUSE_CHIP,
  GEAR_HOUSES,
  GEAR_SPORT_DETAIL,
  GEAR_SPORT_LABEL,
  GEAR_SPORTS,
  emptyGearLog,
  gearCareGuide,
  isGearHouse,
  loadGearCare,
  resetGearCare,
  saveGearCare,
  toggleGearCheck,
  type GearCareLog,
  type GearHouse,
  type GearSport,
  type GearStorage,
} from '../lib/gear-care';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens. Headings use the serif display face.
 */
const CARD_CSS = `
[data-bot="gear-care-guide-card"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 46% at 100% 0%, var(--uml-bg-glow), transparent 48%),
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 14%, transparent), transparent 220px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  border-radius: 28px;
  box-shadow: var(--uml-shadow);
  padding: 1.5rem 1.35rem 1.4rem;
}
html[data-theme="snow"] [data-bot="gear-care-guide-card"] {
  color: var(--uml-ink);
  background: var(--uml-card);
}
:root:not([data-theme="snow"]) [data-bot="gear-care-guide-card"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 46% at 100% 0%, var(--uml-bg-glow), transparent 48%),
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 14%, transparent), transparent 220px),
    var(--uml-card);
}
[data-bot="gear-care-guide-card"] .gear-kicker {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 10px;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--uml-gold);
}
[data-bot="gear-care-guide-card"] .gear-title,
[data-bot="gear-care-guide-card"] .gear-heading {
  font-family: var(--font-display), "Cormorant Garamond", ui-serif, Georgia, serif;
  font-weight: 500;
  color: var(--uml-ink);
}
[data-bot="gear-care-guide-card"] .gear-title {
  margin: 0.35rem 0 0;
  font-size: clamp(1.85rem, 4vw, 3.05rem);
  line-height: 1.02;
}
[data-bot="gear-care-guide-card"] .gear-lead,
[data-bot="gear-care-guide-card"] .gear-copy {
  margin: 0.7rem 0 0;
  max-width: 44rem;
  color: var(--uml-muted);
  font-size: 0.95rem;
  line-height: 1.55;
}
[data-bot="gear-care-guide-card"] .gear-quiet,
[data-bot="gear-care-guide-card"] .gear-honesty {
  margin: 0.85rem 0 0;
  max-width: 44rem;
  color: var(--uml-ink);
  font-size: 0.95rem;
  line-height: 1.55;
}
[data-bot="gear-care-guide-card"] .gear-boundary {
  margin: 0.9rem 0 0;
  max-width: 44rem;
  padding: 0.85rem 1rem;
  border: 1px solid var(--uml-line);
  border-left: 3px solid var(--uml-gold);
  border-radius: 16px;
  background: var(--uml-bg);
  color: var(--uml-ink);
  font-size: 0.92rem;
  line-height: 1.55;
}
[data-bot="gear-care-guide-card"] .gear-rule {
  height: 1px;
  margin: 1.1rem 0 0.9rem;
  border: 0;
  background: linear-gradient(90deg, var(--uml-gold), transparent 82%);
}
[data-bot="gear-care-guide-card"] .gear-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.75rem;
}
[data-bot="gear-care-guide-card"] .gear-chip,
[data-bot="gear-care-guide-card"] .gear-check,
[data-bot="gear-care-guide-card"] .gear-copy-btn,
[data-bot="gear-care-guide-card"] .gear-reset {
  min-height: 44px;
  border-radius: 999px;
  border: 1px solid var(--uml-line);
  background: transparent;
  color: var(--uml-ink);
  cursor: pointer;
}
[data-bot="gear-care-guide-card"] .gear-chip {
  padding: 0.4rem 0.85rem;
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
[data-bot="gear-care-guide-card"] .gear-chip[aria-pressed="true"] {
  background: var(--uml-gold);
  border-color: var(--uml-gold);
  color: var(--uml-gold-ink);
}
[data-bot="gear-care-guide-card"] .gear-chip-detail {
  display: block;
  margin-top: 0.15rem;
  letter-spacing: 0.04em;
  text-transform: none;
  font-size: 12px;
  line-height: 1.35;
}
[data-bot="gear-care-guide-card"] .gear-stack {
  display: grid;
  gap: 0.75rem;
  margin-top: 0.9rem;
}
[data-bot="gear-care-guide-card"] .gear-card {
  border: 1px solid var(--uml-line);
  border-radius: 18px;
  background: var(--uml-surface-2);
  padding: 0.9rem 1rem 1rem;
}
[data-bot="gear-care-guide-card"] .gear-heading {
  margin: 0.2rem 0 0;
  font-size: 1.7rem;
  line-height: 1.1;
}
[data-bot="gear-care-guide-card"] .gear-kicker-sm {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--uml-glacier);
}
[data-bot="gear-care-guide-card"] .gear-source {
  margin: 0.7rem 0 0;
  color: var(--uml-ink);
  font-size: 0.82rem;
  line-height: 1.45;
}
[data-bot="gear-care-guide-card"] .gear-link {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  margin-top: 0.7rem;
  color: var(--uml-gold);
  font-size: 0.82rem;
}
[data-bot="gear-care-guide-card"] .gear-tips {
  margin: 0.7rem 0 0;
  padding: 0 0 0 1.1rem;
  display: grid;
  gap: 0.35rem;
  color: var(--uml-ink);
}
[data-bot="gear-care-guide-card"] .gear-tips li::marker {
  color: var(--uml-gold);
}
[data-bot="gear-care-guide-card"] .gear-check {
  width: 100%;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.75rem;
  align-items: start;
  padding: 0.75rem 0.9rem;
  border-radius: 16px;
  text-align: left;
}
[data-bot="gear-care-guide-card"] .gear-check[data-checked="yes"] {
  border-color: var(--uml-gold);
  background: color-mix(in srgb, var(--uml-gold) 16%, var(--uml-card));
}
[data-bot="gear-care-guide-card"] .gear-check-label {
  display: block;
  color: var(--uml-ink);
  font-size: 0.95rem;
}
[data-bot="gear-care-guide-card"] .gear-check-detail {
  display: block;
  margin-top: 0.2rem;
  color: var(--uml-muted);
  font-size: 0.85rem;
  line-height: 1.45;
}
[data-bot="gear-care-guide-card"] .gear-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}
[data-bot="gear-care-guide-card"] .gear-copy-btn,
[data-bot="gear-care-guide-card"] .gear-reset {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.95rem;
  font-size: 11px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
[data-bot="gear-care-guide-card"] .gear-copy-btn {
  background: var(--uml-gold);
  border-color: var(--uml-gold);
  color: var(--uml-gold-ink);
}
[data-bot="gear-care-guide-card"] .gear-routine {
  width: 100%;
  min-height: 220px;
  margin-top: 0.8rem;
  padding: 0.9rem 1rem;
  border-radius: 18px;
  border: 1px solid var(--uml-line);
  background: var(--uml-bg);
  color: var(--uml-ink);
  font: inherit;
  line-height: 1.5;
  resize: vertical;
}
[data-bot="gear-care-guide-card"] button:focus-visible,
[data-bot="gear-care-guide-card"] a:focus-visible,
[data-bot="gear-care-guide-card"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
  box-shadow: 0 0 0 4px var(--uml-bg);
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="gear-care-guide-card"] button {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="gear-care-guide-card"],
  [data-bot="gear-care-guide-card"] *,
  [data-bot="gear-care-guide-card"] *::before,
  [data-bot="gear-care-guide-card"] *::after {
    transition: none !important;
    animation: none !important;
  }
}
@media print {
  [data-bot="gear-care-guide-card"] .gear-pills,
  [data-bot="gear-care-guide-card"] .gear-copy-btn,
  [data-bot="gear-care-guide-card"] .gear-reset {
    display: none !important;
  }
  [data-bot="gear-care-guide-card"] {
    box-shadow: none !important;
    background: white !important;
    color: black !important;
  }
}
`;

const SPORT_ICON = {
  ski_snowboard: Snowflake,
  fly_fishing: Fish,
  mountain_bike: Bike,
  paddle_water: Waves,
} as const;

export type GearCareGuideCardProps = {
  house?: HouseId | 'together';
};

function readStorage(): GearStorage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function GearCareGuideCard({ house: houseProp }: GearCareGuideCardProps) {
  const initialHouse = isGearHouse(houseProp) ? houseProp : 'together';
  const [house, setHouse] = React.useState<GearHouse>(initialHouse);
  const [sport, setSport] = React.useState<GearSport>('ski_snowboard');
  const [log, setLog] = React.useState<GearCareLog>(() => emptyGearLog(initialHouse));
  const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'manual'>('idle');
  const [notice, setNotice] = React.useState<string | null>(null);
  const routineRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    setHouse(isGearHouse(houseProp) ? houseProp : 'together');
  }, [houseProp]);

  React.useEffect(() => {
    try {
      setLog(loadGearCare(readStorage(), house));
    } catch {
      setLog(emptyGearLog(house));
    }
    setNotice(null);
  }, [house]);

  const guide = React.useMemo(
    () => gearCareGuide({ house, sport, checkedIds: log.checkedIds }),
    [house, sport, log],
  );
  const done = guide.checks.filter((item) => item.checked).length;

  React.useEffect(() => {
    setCopyState('idle');
  }, [guide.routine]);

  React.useEffect(() => {
    if (copyState === 'idle') return;
    const id = window.setTimeout(() => setCopyState('idle'), 2400);
    return () => window.clearTimeout(id);
  }, [copyState]);

  function toggle(id: string) {
    setNotice(null);
    setLog((current) => {
      const base = current.house === house ? current : emptyGearLog(house);
      const next = toggleGearCheck(base, id);
      saveGearCare(readStorage(), next);
      return next;
    });
  }

  function reset() {
    setLog(resetGearCare(readStorage(), house));
    setNotice('Checklist reset for this house.');
    setCopyState('idle');
  }

  async function copyRoutine() {
    const text = guide.routine;
    const node = routineRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setCopyState('copied');
    } catch {
      if (node) {
        node.focus();
        node.select();
      }
      setCopyState('manual');
    }
  }

  const copyNote =
    copyState === 'manual'
      ? 'The routine is selected in the box. Copy it from there.'
      : copyState === 'copied'
        ? 'Copied. Paste it into the group text.'
        : 'One tap copies the group gear-care and entry routine.';

  return (
    <section
      data-bot="gear-care-guide-card"
      data-themes="alpine-pine fresh-snow"
      data-house={guide.house}
      data-sport={guide.sport}
      data-checked={done}
      aria-labelledby="gear-care-title"
    >
      <style>{CARD_CSS}</style>
      <p className="gear-kicker">
        <Snowflake aria-hidden="true" size={14} />
        In-house gear-staging and care
      </p>
      <h2 id="gear-care-title" className="gear-title font-display">
        {guide.title}
      </h2>
      <p className="gear-lead" data-bot="gear-care-lead">
        {guide.lead}
      </p>
      <p className="gear-quiet" data-bot="gear-care-quiet">
        Quiet hours {guide.quietClock}
        {guide.quietSentences.map((sentence) => (
          <span key={sentence}> {sentence}</span>
        ))}
      </p>
      <p className="gear-boundary" role="note" data-bot="gear-care-boundary">
        {guide.boundary}
      </p>
      <hr className="gear-rule" />

      <div className="gear-pills" role="group" aria-label="House">
        {GEAR_HOUSES.map((id) => (
          <button
            key={id}
            type="button"
            className="gear-chip"
            data-bot={`gear-care-house-${id}`}
            aria-pressed={house === id}
            onClick={() => setHouse(id)}
          >
            {GEAR_HOUSE_CHIP[id]}
            <span className="gear-chip-detail">{id === 'together' ? 'River + Ranch' : GEAR_HOUSE_CHIP[id]}</span>
          </button>
        ))}
      </div>

      <div className="gear-pills" role="group" aria-label="Sport">
        {GEAR_SPORTS.map((id) => {
          const Icon = SPORT_ICON[id];
          return (
            <button
              key={id}
              type="button"
              className="gear-chip"
              data-bot={`gear-care-sport-${id}`}
              aria-pressed={sport === id}
              onClick={() => setSport(id)}
            >
              <Icon aria-hidden="true" size={14} /> {GEAR_SPORT_LABEL[id]}
              <span className="gear-chip-detail">{GEAR_SPORT_DETAIL[id]}</span>
            </button>
          );
        })}
      </div>

      <div className="gear-stack" data-bot="gear-care-stations">
        {guide.stations.map((station) => (
          <article
            key={station.id}
            className="gear-card"
            data-bot={`gear-care-station-${station.id}`}
            data-station-house={station.house}
          >
            <p className="gear-kicker-sm">{station.kicker}</p>
            <h3 className="gear-heading font-display">{station.title}</h3>
            <p className="gear-source">{station.citations.join(' · ')}</p>
            <ul className="gear-tips">
              {station.guidance.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <div className="gear-stack" data-bot="gear-care-sport-care">
        <p className="gear-kicker-sm">{guide.sportLabel}</p>
        <h3 className="gear-heading font-display">This sport</h3>
        <ul className="gear-tips">
          {guide.sportCare.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>

      <div className="gear-stack">
        <h3 className="gear-heading font-display">House stewardship</h3>
        <ul className="gear-tips" data-bot="gear-care-stewardship">
          {guide.stewardship.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>

      <div className="gear-stack" data-bot="gear-care-checklist">
        <p className="gear-kicker-sm" data-bot="gear-care-progress">
          {done} of {guide.checks.length} on the return list
        </p>
        <h3 className="gear-heading font-display">Return to the house</h3>
        <div className="gear-stack" role="list">
          {guide.checks.map((item) => (
            <button
              key={item.id}
              type="button"
              role="checkbox"
              className="gear-check"
              data-bot={`gear-care-check-${item.id}`}
              data-checked={item.checked ? 'yes' : 'no'}
              aria-checked={item.checked}
              onClick={() => toggle(item.id)}
            >
              <span aria-hidden="true">{item.checked ? '✓' : '○'}</span>
              <span>
                <span className="gear-check-label">{item.label}</span>
                <span className="gear-check-detail">{item.detail}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="gear-actions">
          <button type="button" className="gear-reset" data-bot="gear-care-reset" onClick={reset}>
            <RotateCcw aria-hidden="true" size={14} />
            Reset checklist
          </button>
        </div>
        {notice ? (
          <p className="gear-copy" data-bot="gear-care-notice" aria-live="polite">
            {notice}
          </p>
        ) : null}
      </div>

      <div className="gear-stack">
        <h3 className="gear-heading font-display">Utah Valley tune and rental search</h3>
        <p className="gear-copy" data-bot="gear-care-maps-note">
          {guide.mapsNote}
        </p>
        <a className="gear-link" href={guide.mapsUrl} target="_blank" rel="noreferrer" data-bot="gear-care-maps">
          Utah Valley ski, bike, and fly-shop search
          <ExternalLink aria-hidden="true" size={12} />
        </a>
      </div>

      <div className="gear-stack">
        <button
          type="button"
          className="gear-copy-btn"
          data-bot="gear-care-copy"
          data-copied={copyState === 'copied' ? 'yes' : 'no'}
          onClick={() => void copyRoutine()}
        >
          {copyState === 'copied' ? <Check aria-hidden="true" size={14} /> : <Copy aria-hidden="true" size={14} />}
          {copyState === 'copied' ? 'Copied' : 'Copy Group Gear-Care & Entry Routine'}
        </button>
        <p className="gear-copy" data-bot="gear-care-copy-status" aria-live="polite">
          {copyNote}
        </p>
        <textarea
          ref={routineRef}
          className="gear-routine"
          readOnly
          rows={16}
          value={guide.routine}
          aria-label="Group Gear-Care and Entry Routine"
          data-bot="gear-care-routine"
        />
      </div>
    </section>
  );
}
