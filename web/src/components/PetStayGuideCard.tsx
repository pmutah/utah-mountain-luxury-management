import * as React from 'react';
import { Check, Copy, Dog, ExternalLink, MapPin, ShieldCheck, Snowflake, Sun } from 'lucide-react';
import {
  PAW_SEASONS,
  PET_TRAIL_CATEGORIES,
  petStayGuide,
  type PawSeason,
  type PetStayScope,
  type PetTrailCategory,
} from '../lib/pet-stay-guide';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens. Headings use the serif display face.
 */
const CARD_CSS = `
[data-bot="pet-stay-guide-card"] {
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
[data-bot="pet-stay-guide-card"] .pet-kicker {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 10px;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--uml-gold);
}
[data-bot="pet-stay-guide-card"] .pet-title,
[data-bot="pet-stay-guide-card"] .pet-heading {
  font-family: var(--font-display), "Cormorant Garamond", ui-serif, Georgia, serif;
  font-weight: 500;
  color: var(--uml-ink);
}
[data-bot="pet-stay-guide-card"] .pet-title {
  margin: 0.35rem 0 0;
  font-size: clamp(1.85rem, 4vw, 3.05rem);
  line-height: 1.02;
}
[data-bot="pet-stay-guide-card"] .pet-lead,
[data-bot="pet-stay-guide-card"] .pet-copy {
  margin: 0.7rem 0 0;
  max-width: 44rem;
  color: var(--uml-muted);
  font-size: 0.95rem;
  line-height: 1.55;
}
[data-bot="pet-stay-guide-card"] .pet-honesty {
  margin: 0.85rem 0 0;
  max-width: 44rem;
  color: var(--uml-ink);
  font-size: 0.95rem;
  line-height: 1.55;
}
[data-bot="pet-stay-guide-card"] .pet-warning {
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
[data-bot="pet-stay-guide-card"] .pet-rule {
  height: 1px;
  margin: 1.1rem 0 0.9rem;
  border: 0;
  background: linear-gradient(90deg, var(--uml-gold), transparent 82%);
}
[data-bot="pet-stay-guide-card"] .pet-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.75rem;
}
[data-bot="pet-stay-guide-card"] .pet-chip,
[data-bot="pet-stay-guide-card"] .pet-check,
[data-bot="pet-stay-guide-card"] .pet-copy-btn {
  min-height: 44px;
  border-radius: 999px;
  border: 1px solid var(--uml-line);
  background: transparent;
  color: var(--uml-ink);
  cursor: pointer;
}
[data-bot="pet-stay-guide-card"] .pet-chip {
  padding: 0.4rem 0.85rem;
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
[data-bot="pet-stay-guide-card"] .pet-chip[aria-pressed="true"] {
  background: var(--uml-gold);
  border-color: var(--uml-gold);
  color: var(--uml-gold-ink);
}
[data-bot="pet-stay-guide-card"] .pet-chip-detail {
  display: block;
  margin-top: 0.15rem;
  letter-spacing: 0.04em;
  text-transform: none;
  font-size: 12px;
  line-height: 1.35;
}
[data-bot="pet-stay-guide-card"] .pet-stack {
  display: grid;
  gap: 0.75rem;
  margin-top: 0.9rem;
}
[data-bot="pet-stay-guide-card"] .pet-card {
  border: 1px solid var(--uml-line);
  border-radius: 18px;
  background: var(--uml-surface-2);
  padding: 0.9rem 1rem 1rem;
}
[data-bot="pet-stay-guide-card"] .pet-heading {
  margin: 0.2rem 0 0;
  font-size: 1.7rem;
  line-height: 1.1;
}
[data-bot="pet-stay-guide-card"] .pet-kicker-sm {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--uml-glacier);
}
[data-bot="pet-stay-guide-card"] .pet-source {
  margin: 0.7rem 0 0;
  color: var(--uml-ink);
  font-size: 0.82rem;
  line-height: 1.45;
}
[data-bot="pet-stay-guide-card"] .pet-link {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  margin-top: 0.7rem;
  color: var(--uml-gold);
  font-size: 0.82rem;
}
[data-bot="pet-stay-guide-card"] .pet-tips {
  margin: 0.7rem 0 0;
  padding: 0 0 0 1.1rem;
  display: grid;
  gap: 0.35rem;
  color: var(--uml-ink);
}
[data-bot="pet-stay-guide-card"] .pet-tips li::marker {
  color: var(--uml-gold);
}
[data-bot="pet-stay-guide-card"] .pet-check {
  width: 100%;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.75rem;
  align-items: start;
  padding: 0.75rem 0.9rem;
  border-radius: 16px;
  text-align: left;
}
[data-bot="pet-stay-guide-card"] .pet-check[data-checked="yes"] {
  border-color: var(--uml-gold);
  background: color-mix(in srgb, var(--uml-gold) 16%, var(--uml-card));
}
[data-bot="pet-stay-guide-card"] .pet-check-label {
  display: block;
  color: var(--uml-ink);
  font-size: 0.95rem;
}
[data-bot="pet-stay-guide-card"] .pet-check-detail {
  display: block;
  margin-top: 0.2rem;
  color: var(--uml-muted);
  font-size: 0.85rem;
  line-height: 1.45;
}
[data-bot="pet-stay-guide-card"] .pet-copy-btn {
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
[data-bot="pet-stay-guide-card"] .pet-brief {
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
[data-bot="pet-stay-guide-card"] button:focus-visible,
[data-bot="pet-stay-guide-card"] a:focus-visible,
[data-bot="pet-stay-guide-card"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
  box-shadow: 0 0 0 4px var(--uml-bg);
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="pet-stay-guide-card"] button {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="pet-stay-guide-card"] button,
  [data-bot="pet-stay-guide-card"] a,
  [data-bot="pet-stay-guide-card"] textarea {
    transition: none !important;
    animation: none !important;
  }
}
@media print {
  [data-bot="pet-stay-guide-card"] .pet-pills,
  [data-bot="pet-stay-guide-card"] .pet-copy-btn {
    display: none !important;
  }
  [data-bot="pet-stay-guide-card"] {
    box-shadow: none !important;
    background: white !important;
    color: black !important;
  }
}
`;

const CATEGORY_ICON = {
  leashed_canyon_valley: MapPin,
  watershed_no_dogs: ShieldCheck,
  dog_parks_stops: Dog,
} as const;

export type PetStayGuideCardProps = {
  house?: PetStayScope;
};

export function PetStayGuideCard({ house }: PetStayGuideCardProps) {
  const [category, setCategory] = React.useState<PetTrailCategory>('leashed_canyon_valley');
  const [season, setSeason] = React.useState<PawSeason>('winter');
  const [packed, setPacked] = React.useState<string[]>([]);
  const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'manual'>('idle');
  const briefRef = React.useRef<HTMLTextAreaElement>(null);
  const guide = React.useMemo(() => petStayGuide({ house, category, season, packed }), [house, category, season, packed]);
  const done = guide.pack.filter((item) => item.packed).length;

  React.useEffect(() => {
    setCopyState('idle');
  }, [guide.brief]);

  React.useEffect(() => {
    if (copyState === 'idle') return;
    const id = window.setTimeout(() => setCopyState('idle'), 2400);
    return () => window.clearTimeout(id);
  }, [copyState]);

  function toggle(id: string) {
    setPacked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function copyBrief() {
    const text = guide.brief;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        setCopyState('copied');
        return;
      }
    } catch {
      // The browser blocked the clipboard. Select the brief so it can still be copied.
    }
    const node = briefRef.current;
    if (!node) {
      setCopyState('manual');
      return;
    }
    node.focus();
    node.select();
    setCopyState('manual');
  }

  const copyNote =
    copyState === 'manual'
      ? 'The brief is selected in the box. Copy it from there.'
      : copyState === 'copied'
        ? 'Copied. Paste it into Nora chat or the family text.'
        : 'Paste this into Nora chat or the family text.';

  return (
    <section
      data-bot="pet-stay-guide-card"
      data-themes="alpine-pine fresh-snow"
      data-house={guide.scope}
      data-category={guide.category}
      data-season={guide.season}
      aria-labelledby="pet-stay-guide-title"
    >
      <style>{CARD_CSS}</style>
      <p className="pet-kicker">
        <Dog aria-hidden="true" size={14} />
        Dogs, yards, and watershed trails
      </p>
      <h2 id="pet-stay-guide-title" className="pet-title font-display">
        {guide.title}
      </h2>
      <p className="pet-lead" data-bot="pet-stay-label">
        {guide.stayLabel}
      </p>
      <p className="pet-honesty" data-bot="pet-stay-nora">
        {guide.askNora}
      </p>
      <p className="pet-honesty" data-bot="pet-stay-hold">
        {guide.holdLine}
      </p>
      <p className="pet-warning" role="note" data-bot="pet-watershed-warning">
        {guide.watershedWarning}
      </p>
      <hr className="pet-rule" />

      <div className="pet-stack" data-bot="pet-policies">
        {guide.policies.map((policy) => (
          <article key={policy.house} className="pet-card" data-bot={`pet-policy-${policy.house}`}>
            <p className="pet-kicker-sm">Published pet rule</p>
            <h3 className="pet-heading font-display">{policy.name}</h3>
            <p className="pet-honesty" data-bot={`pet-rule-${policy.house}`}>
              {policy.rule}
            </p>
            <p className="pet-copy" data-bot={`pet-grounds-${policy.house}`}>
              {policy.grounds}
            </p>
          </article>
        ))}
      </div>

      <div className="pet-pills" role="group" aria-label="Trail filter">
        {PET_TRAIL_CATEGORIES.map((item) => {
          const Icon = CATEGORY_ICON[item.id];
          return (
            <button
              key={item.id}
              type="button"
              className="pet-chip"
              data-bot={`pet-trail-${item.id}`}
              aria-pressed={category === item.id}
              onClick={() => setCategory(item.id)}
            >
              <Icon aria-hidden="true" size={14} /> {item.label}
              <span className="pet-chip-detail">{item.detail}</span>
            </button>
          );
        })}
      </div>

      <div className="pet-stack" data-bot="pet-stops">
        {guide.stops.map((trail) => (
          <article key={trail.id} className="pet-card" data-bot={`pet-stop-${trail.id}`} data-access={trail.access}>
            <p className="pet-kicker-sm">{trail.accessLabel}</p>
            <h3 className="pet-heading font-display">{trail.name}</h3>
            <p className="pet-copy">{trail.area}</p>
            <p className="pet-copy">{trail.note}</p>
            <p className="pet-source">{trail.source}</p>
            <a
              className="pet-link"
              href={trail.mapsUrl}
              target="_blank"
              rel="noreferrer"
              data-bot={`pet-map-${trail.id}`}
            >
              Map search
              <ExternalLink aria-hidden="true" size={12} />
            </a>
          </article>
        ))}
      </div>

      <div className="pet-pills" role="group" aria-label="Paw season">
        {PAW_SEASONS.map((item) => {
          const Icon = item.id === 'winter' ? Snowflake : Sun;
          return (
            <button
              key={item.id}
              type="button"
              className="pet-chip"
              data-bot={`pet-season-${item.id}`}
              aria-pressed={season === item.id}
              onClick={() => setSeason(item.id)}
            >
              <Icon aria-hidden="true" size={14} /> {item.label}
              <span className="pet-chip-detail">{item.detail}</span>
            </button>
          );
        })}
      </div>
      <ul className="pet-tips" data-bot="pet-paw-tips">
        {guide.seasonTips.map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>

      <div className="pet-stack" data-bot="pet-pack-list">
        <p className="pet-kicker-sm" data-bot="pet-pack-progress">
          {done} of {guide.pack.length} packed
        </p>
        <h3 className="pet-heading font-display">Dog packing checklist</h3>
        <div className="pet-stack" role="list">
          {guide.pack.map((item) => (
            <button
              key={item.id}
              type="button"
              role="checkbox"
              className="pet-check"
              data-bot={`pet-pack-${item.id}`}
              data-checked={item.packed ? 'yes' : 'no'}
              aria-checked={item.packed}
              onClick={() => toggle(item.id)}
            >
              <span aria-hidden="true">{item.packed ? '✓' : '○'}</span>
              <span>
                <span className="pet-check-label">{item.label}</span>
                <span className="pet-check-detail">{item.detail}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="pet-stack">
        <button
          type="button"
          className="pet-copy-btn"
          data-bot="pet-stay-copy"
          data-copied={copyState === 'copied' ? 'yes' : 'no'}
          onClick={() => void copyBrief()}
        >
          {copyState === 'copied' ? <Check aria-hidden="true" size={14} /> : <Copy aria-hidden="true" size={14} />}
          {copyState === 'copied' ? 'Copied' : 'Copy Dog-Travel & Trail Brief'}
        </button>
        <p className="pet-copy" data-bot="pet-stay-copy-status" aria-live="polite">
          {copyNote}
        </p>
        <textarea
          ref={briefRef}
          className="pet-brief"
          readOnly
          rows={14}
          value={guide.brief}
          aria-label="Dog-travel and trail brief"
          data-bot="pet-stay-brief"
        />
      </div>
    </section>
  );
}
