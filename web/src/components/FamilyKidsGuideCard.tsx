import * as React from 'react';
import { Check, Copy, ExternalLink, MapPin, ShieldCheck, Snowflake, Sun } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  FAMILY_AGE_BANDS,
  FAMILY_CHECK_GROUPS,
  FAMILY_HOUSES,
  FAMILY_SEASONS,
  buildFamilyKidsGuide,
  type FamilyAgeBand,
  type FamilySeason,
} from '../lib/family-kids-guide';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const CARD_CSS = `
[data-bot="family-kids-guide-card"] {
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
[data-bot="family-kids-guide-card"] .family-kicker {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 10px;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--uml-gold);
}
[data-bot="family-kids-guide-card"] .family-title,
[data-bot="family-kids-guide-card"] .family-heading {
  font-family: var(--font-display), "Cormorant Garamond", ui-serif, Georgia, serif;
  font-weight: 500;
  color: var(--uml-ink);
}
[data-bot="family-kids-guide-card"] .family-title {
  margin: 0.35rem 0 0;
  font-size: clamp(2rem, 4vw, 3.15rem);
  line-height: 0.95;
}
[data-bot="family-kids-guide-card"] .family-lead,
[data-bot="family-kids-guide-card"] .family-copy {
  margin: 0.7rem 0 0;
  max-width: 42rem;
  color: var(--uml-muted);
  font-size: 0.95rem;
  line-height: 1.55;
}
[data-bot="family-kids-guide-card"] .family-honesty {
  margin: 0.85rem 0 0;
  max-width: 42rem;
  color: var(--uml-ink);
  font-size: 0.95rem;
  line-height: 1.55;
}
[data-bot="family-kids-guide-card"] .family-rule {
  height: 1px;
  margin: 1.1rem 0 0.9rem;
  border: 0;
  background: linear-gradient(90deg, var(--uml-gold), transparent 82%);
}
[data-bot="family-kids-guide-card"] .family-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.75rem;
}
[data-bot="family-kids-guide-card"] .family-chip,
[data-bot="family-kids-guide-card"] .family-check,
[data-bot="family-kids-guide-card"] .family-copy-btn {
  min-height: 44px;
  border-radius: 999px;
  border: 1px solid var(--uml-line);
  background: transparent;
  color: var(--uml-ink);
  cursor: pointer;
}
[data-bot="family-kids-guide-card"] .family-chip {
  padding: 0.4rem 0.85rem;
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
[data-bot="family-kids-guide-card"] .family-chip[aria-pressed="true"] {
  background: var(--uml-gold);
  border-color: var(--uml-gold);
  color: var(--uml-gold-ink);
}
[data-bot="family-kids-guide-card"] .family-chip-detail {
  display: block;
  margin-top: 0.15rem;
  letter-spacing: 0.04em;
  text-transform: none;
  font-size: 12px;
  line-height: 1.35;
}
[data-bot="family-kids-guide-card"] .family-stack {
  display: grid;
  gap: 0.75rem;
  margin-top: 0.9rem;
}
[data-bot="family-kids-guide-card"] .family-card,
[data-bot="family-kids-guide-card"] .family-well {
  border: 1px solid var(--uml-line);
  border-radius: 18px;
  background: var(--uml-surface-2);
  padding: 0.9rem 1rem 1rem;
}
[data-bot="family-kids-guide-card"] .family-well {
  background: var(--uml-bg);
}
[data-bot="family-kids-guide-card"] .family-heading {
  margin: 0.2rem 0 0;
  font-size: 1.7rem;
  line-height: 1.1;
}
[data-bot="family-kids-guide-card"] .family-kicker-sm {
  margin: 0;
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--uml-glacier);
}
[data-bot="family-kids-guide-card"] .family-source {
  margin: 0.7rem 0 0;
  color: var(--uml-ink);
  font-size: 0.82rem;
  line-height: 1.45;
}
[data-bot="family-kids-guide-card"] .family-link {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  margin-top: 0.7rem;
  color: var(--uml-gold);
  font-size: 0.82rem;
}
[data-bot="family-kids-guide-card"] .family-layers {
  margin: 0.7rem 0 0;
  padding: 0 0 0 1.1rem;
  display: grid;
  gap: 0.35rem;
  color: var(--uml-ink);
}
[data-bot="family-kids-guide-card"] .family-check {
  width: 100%;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.75rem;
  align-items: start;
  padding: 0.75rem 0.9rem;
  border-radius: 16px;
  text-align: left;
}
[data-bot="family-kids-guide-card"] .family-check[data-checked="yes"] {
  border-color: var(--uml-gold);
  background: color-mix(in srgb, var(--uml-gold) 16%, var(--uml-card));
}
[data-bot="family-kids-guide-card"] .family-check-label {
  display: block;
  color: var(--uml-ink);
  font-size: 0.95rem;
}
[data-bot="family-kids-guide-card"] .family-check-detail {
  display: block;
  margin-top: 0.2rem;
  color: var(--uml-muted);
  font-size: 0.85rem;
  line-height: 1.45;
}
[data-bot="family-kids-guide-card"] .family-copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.95rem;
  background: var(--uml-gold);
  border-color: var(--uml-gold);
  color: var(--uml-gold-ink);
  font-size: 11px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
[data-bot="family-kids-guide-card"] .family-sheet {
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
[data-bot="family-kids-guide-card"] button:focus-visible,
[data-bot="family-kids-guide-card"] a:focus-visible,
[data-bot="family-kids-guide-card"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="family-kids-guide-card"] button {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="family-kids-guide-card"] button,
  [data-bot="family-kids-guide-card"] a,
  [data-bot="family-kids-guide-card"] textarea {
    transition: none !important;
  }
}
`;

function storageKey(house: HouseId, age: FamilyAgeBand, season: FamilySeason): string {
  return `uml-family-kids:${house}:${age}:${season}`;
}

function readChecks(key: string, allowed: readonly string[]): Set<string> {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return new Set();
    const ok = new Set(allowed);
    return new Set(parsed.filter((id): id is string => typeof id === 'string' && ok.has(id)));
  } catch {
    return new Set();
  }
}

function writeChecks(key: string, ids: Set<string>): void {
  try {
    window.localStorage.setItem(key, JSON.stringify([...ids]));
  } catch {
    // Private mode can refuse storage. Checks still live in component state.
  }
}

export function FamilyKidsGuideCard({ house }: { house?: HouseId }) {
  const [picked, setPicked] = React.useState<HouseId>(house ?? 'river');
  const [seenHouse, setSeenHouse] = React.useState(house);
  const [age, setAge] = React.useState<FamilyAgeBand>('mixed_ages');
  const [season, setSeason] = React.useState<FamilySeason>('winter');
  const [checked, setChecked] = React.useState<Set<string>>(() => new Set());
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'manual'>('idle');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  if (house !== seenHouse) {
    setSeenHouse(house);
    if (house) setPicked(house);
  }

  const active = house ?? picked;
  const guide = React.useMemo(() => buildFamilyKidsGuide({ house: active, age, season }), [active, age, season]);
  const key = storageKey(active, age, season);
  const done = guide.checklist.filter((item) => checked.has(item.id)).length;

  React.useEffect(() => {
    setChecked(readChecks(key, guide.checklist.map((item) => item.id)));
    setLoadedKey(key);
  }, [guide.checklist, key]);

  React.useEffect(() => {
    setCopyState('idle');
  }, [guide.sheet]);

  React.useEffect(() => {
    if (copyState === 'idle') return;
    const id = window.setTimeout(() => setCopyState('idle'), 2400);
    return () => window.clearTimeout(id);
  }, [copyState]);

  function toggle(id: string) {
    setChecked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      if (loadedKey === key) writeChecks(key, next);
      return next;
    });
  }

  async function copySheet() {
    const text = guide.sheet;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        setCopyState('copied');
        return;
      }
    } catch {
      // The browser blocked the clipboard. Select the sheet so it can still be copied.
    }
    const area = sheetRef.current;
    if (!area) {
      setCopyState('manual');
      return;
    }
    area.focus();
    area.select();
    setCopyState('manual');
  }

  return (
    <section
      data-bot="family-kids-guide-card"
      data-themes="alpine-pine fresh-snow"
      data-house={active}
      data-age={age}
      data-season={season}
      aria-labelledby="family-kids-title"
    >
      <style>{CARD_CSS}</style>
      <p className="family-kicker">
        <ShieldCheck aria-hidden="true" size={14} />
        Family, toddler, and kids
      </p>
      <h2 id="family-kids-title" className="family-title font-display">
        House safety, play, and packing
      </h2>
      <p className="family-lead" data-bot="family-kids-lead">
        {guide.houseName}. {guide.ageLead}
      </p>
      <p className="family-honesty" data-bot="family-kids-honesty">
        {guide.askNora}
      </p>
      <hr className="family-rule" />

      {house ? null : (
        <div className="family-pills" role="group" aria-label="House">
          {FAMILY_HOUSES.map((item) => (
            <button
              key={item.id}
              type="button"
              className="family-chip"
              data-bot={`family-kids-house-${item.id}`}
              aria-pressed={active === item.id}
              onClick={() => setPicked(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      <div className="family-pills" role="group" aria-label="Age band">
        {FAMILY_AGE_BANDS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="family-chip"
            data-bot={`family-kids-age-${item.id}`}
            aria-pressed={age === item.id}
            onClick={() => setAge(item.id)}
          >
            {item.label}
            <span className="family-chip-detail">{item.detail}</span>
          </button>
        ))}
      </div>

      <div className="family-pills" role="group" aria-label="Season">
        {FAMILY_SEASONS.map((item) => {
          const Icon = item.id === 'winter' ? Snowflake : Sun;
          return (
            <button
              key={item.id}
              type="button"
              className="family-chip"
              data-bot={`family-kids-season-${item.id}`}
              aria-pressed={season === item.id}
              onClick={() => setSeason(item.id)}
            >
              <Icon aria-hidden="true" size={14} /> {item.label}
              <span className="family-chip-detail">{item.detail}</span>
            </button>
          );
        })}
      </div>

      <div className="family-stack" data-bot="family-kids-gear">
        {guide.gear.map((line) => (
          <article key={line.id} className="family-card" data-bot={`family-kids-gear-${line.id}`} data-status={line.status}>
            <p className="family-kicker-sm">{line.status === 'published' ? 'Published on the listing' : 'Not on the listing'}</p>
            <h3 className="family-heading font-display">{line.label}</h3>
            <p className="family-copy">{line.detail}</p>
          </article>
        ))}
      </div>

      <div className="family-stack" data-bot="family-kids-play">
        {guide.play.map((play) => (
          <article key={play.id} className="family-card" data-bot={`family-kids-play-${play.id}`}>
            <p className="family-kicker-sm">Play at the house</p>
            <h3 className="family-heading font-display">{play.title}</h3>
            <p className="family-copy">{play.detail}</p>
            <p className="family-source">From the house: {play.source}</p>
          </article>
        ))}
      </div>

      <div className="family-stack" data-bot="family-kids-safety">
        {guide.safety.map((note) => (
          <article key={note.id} className="family-well" data-bot={`family-kids-safety-${note.id}`}>
            <p className="family-kicker-sm">Safety</p>
            <h3 className="family-heading font-display">{note.title}</h3>
            <p className="family-copy">{note.detail}</p>
          </article>
        ))}
      </div>

      <article className="family-card family-stack" data-bot="family-kids-layers">
        <p className="family-kicker-sm">{guide.seasonLabel}</p>
        <h3 className="family-heading font-display">{guide.layers.title}</h3>
        <p className="family-copy">{guide.layers.detail}</p>
        <ul className="family-layers">
          {guide.layers.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </article>

      <div className="family-stack" data-bot="family-kids-stops">
        {guide.stops.map((stop) => (
          <article key={stop.id} className="family-card" data-bot={`family-kids-stop-${stop.id}`}>
            <p className="family-kicker-sm">
              <MapPin aria-hidden="true" size={12} /> Family stop
            </p>
            <h3 className="family-heading font-display">{stop.name}</h3>
            <p className="family-copy">{stop.detail}</p>
            <a
              className="family-link"
              href={stop.mapsUrl}
              target="_blank"
              rel="noreferrer"
              data-bot={`family-kids-maps-${stop.id}`}
            >
              Google Maps
              <ExternalLink aria-hidden="true" size={12} />
            </a>
          </article>
        ))}
      </div>

      <p className="family-well family-honesty" data-bot="family-kids-sunday">
        {guide.sundayErrand}
      </p>
      {guide.errandNote ? (
        <p className="family-copy" data-bot="family-kids-errand-note">
          {guide.errandNote}
        </p>
      ) : null}

      <div className="family-stack" data-bot="family-kids-checklist">
        <p className="family-kicker-sm" data-bot="family-kids-progress">
          {done} of {guide.checklist.length} checked
        </p>
        {FAMILY_CHECK_GROUPS.map((group) => {
          const items = guide.checklist.filter((item) => item.group === group.id);
          if (items.length === 0) return null;
          return (
            <div key={group.id}>
              <h3 className="family-heading font-display">{group.label}</h3>
              <div className="family-stack" role="list">
                {items.map((item) => {
                  const on = checked.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="checkbox"
                      className="family-check"
                      data-bot={`family-kids-check-${item.id}`}
                      data-checked={on ? 'yes' : 'no'}
                      aria-checked={on}
                      onClick={() => toggle(item.id)}
                    >
                      <span aria-hidden="true">{on ? '✓' : '○'}</span>
                      <span>
                        <span className="family-check-label">{item.label}</span>
                        <span className="family-check-detail">{item.detail}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="family-stack">
        <button type="button" className="family-copy-btn" data-bot="family-kids-copy" onClick={() => void copySheet()}>
          {copyState === 'copied' ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}
          {copyState === 'copied' ? 'Copied' : 'Copy prep sheet'}
        </button>
        <p data-bot="family-kids-copy-note" aria-live="polite">
          {copyState === 'manual' ? 'The prep sheet is selected in the box below.' : 'Copy the family and kids prep sheet into your notes.'}
        </p>
        <textarea
          ref={sheetRef}
          className="family-sheet"
          data-bot="family-kids-sheet"
          readOnly
          value={guide.sheet}
          aria-label="Family and kids prep sheet"
        />
      </div>
    </section>
  );
}
