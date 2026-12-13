import * as React from 'react';
import { Check, Copy, ExternalLink, MapPin, RotateCcw, ShieldCheck } from 'lucide-react';
import {
  PASS_ACTIVITIES,
  PASS_HOUSES,
  PASS_RESIDENCIES,
  PASSES_EMPTY_PLAN,
  PASSES_HONESTY,
  buildUtahPassesGuide,
  formatGroupPassSheet,
  loadPassChecklist,
  passProgress,
  resetPassChecklist,
  savePassChecklist,
  togglePassCheck,
  type PassActivity,
  type PassHouse,
  type PassResidency,
} from '../lib/utah-passes';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const CARD_CSS = `
[data-bot="utah-passes-guide"] {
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
[data-bot="utah-passes-guide"] .passes-kicker {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 10px;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--uml-gold);
}
[data-bot="utah-passes-guide"] .passes-title,
[data-bot="utah-passes-guide"] .passes-heading {
  font-family: var(--font-display), "Cormorant Garamond", ui-serif, Georgia, serif;
  font-weight: 500;
  color: var(--uml-ink);
}
[data-bot="utah-passes-guide"] .passes-title {
  margin: 0.35rem 0 0;
  font-size: clamp(2rem, 4vw, 3.15rem);
  line-height: 0.95;
}
[data-bot="utah-passes-guide"] .passes-lead,
[data-bot="utah-passes-guide"] .passes-copy {
  margin: 0.7rem 0 0;
  max-width: 42rem;
  color: var(--uml-muted);
  font-size: 0.95rem;
  line-height: 1.55;
}
[data-bot="utah-passes-guide"] .passes-honesty {
  margin: 0.85rem 0 0;
  max-width: 42rem;
  color: var(--uml-ink);
  font-size: 0.95rem;
  line-height: 1.55;
}
[data-bot="utah-passes-guide"] .passes-rule {
  height: 1px;
  margin: 1.1rem 0 0.9rem;
  border: 0;
  background: linear-gradient(90deg, var(--uml-gold), transparent 82%);
}
[data-bot="utah-passes-guide"] .passes-pills,
[data-bot="utah-passes-guide"] .passes-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  align-items: center;
  margin-top: 0.75rem;
}
[data-bot="utah-passes-guide"] .passes-chip,
[data-bot="utah-passes-guide"] .passes-check,
[data-bot="utah-passes-guide"] .passes-copy-btn,
[data-bot="utah-passes-guide"] .passes-reset {
  min-height: 44px;
  border-radius: 999px;
  border: 1px solid var(--uml-line);
  background: transparent;
  color: var(--uml-ink);
  cursor: pointer;
}
[data-bot="utah-passes-guide"] .passes-chip {
  padding: 0.4rem 0.85rem;
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
[data-bot="utah-passes-guide"] .passes-chip[aria-pressed="true"] {
  background: var(--uml-gold);
  border-color: var(--uml-gold);
  color: var(--uml-gold-ink);
}
[data-bot="utah-passes-guide"] .passes-chip-detail {
  display: block;
  margin-top: 0.15rem;
  letter-spacing: 0.04em;
  text-transform: none;
  font-size: 12px;
  line-height: 1.35;
}
[data-bot="utah-passes-guide"] .passes-stack {
  display: grid;
  gap: 0.75rem;
  margin-top: 0.9rem;
}
[data-bot="utah-passes-guide"] .passes-card,
[data-bot="utah-passes-guide"] .passes-well {
  border: 1px solid var(--uml-line);
  border-radius: 18px;
  background: var(--uml-surface-2);
  padding: 0.9rem 1rem 1rem;
}
[data-bot="utah-passes-guide"] .passes-well {
  background: var(--uml-bg);
}
[data-bot="utah-passes-guide"] .passes-heading {
  margin: 0.2rem 0 0;
  font-size: 1.7rem;
  line-height: 1.1;
}
[data-bot="utah-passes-guide"] .passes-kicker-sm {
  margin: 0;
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--uml-glacier);
}
[data-bot="utah-passes-guide"] .passes-link {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  margin-top: 0.7rem;
  margin-right: 0.8rem;
  color: var(--uml-gold);
  font-size: 0.82rem;
}
[data-bot="utah-passes-guide"] .passes-drive {
  margin: 0.45rem 0 0;
  color: var(--uml-ink);
  font-size: 0.88rem;
  line-height: 1.45;
}
[data-bot="utah-passes-guide"] .passes-check {
  width: 100%;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.75rem;
  align-items: start;
  padding: 0.75rem 0.9rem;
  border-radius: 16px;
  text-align: left;
}
[data-bot="utah-passes-guide"] .passes-check[data-checked="yes"] {
  border-color: var(--uml-gold);
  background: color-mix(in srgb, var(--uml-gold) 16%, var(--uml-card));
}
[data-bot="utah-passes-guide"] .passes-check-label {
  display: block;
  color: var(--uml-ink);
  font-size: 0.95rem;
}
[data-bot="utah-passes-guide"] .passes-check-detail {
  display: block;
  margin-top: 0.2rem;
  color: var(--uml-muted);
  font-size: 0.85rem;
  line-height: 1.45;
}
[data-bot="utah-passes-guide"] .passes-copy-btn {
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
[data-bot="utah-passes-guide"] .passes-reset {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.95rem;
  font-size: 11px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
[data-bot="utah-passes-guide"] .passes-sheet {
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
[data-bot="utah-passes-guide"] button:focus-visible,
[data-bot="utah-passes-guide"] a:focus-visible,
[data-bot="utah-passes-guide"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="utah-passes-guide"] button {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="utah-passes-guide"] button,
  [data-bot="utah-passes-guide"] a,
  [data-bot="utah-passes-guide"] textarea {
    transition: none !important;
  }
}
`;

export type UtahPassesGuideProps = {
  /** River, Ranch, Lindon, or the River + Ranch compound. Omit to let the guest choose. */
  house?: PassHouse;
};

export function UtahPassesGuide({ house }: UtahPassesGuideProps) {
  const titleId = React.useId();
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const [picked, setPicked] = React.useState<PassHouse>(house ?? 'river');
  const [seenHouse, setSeenHouse] = React.useState(house);
  const [activities, setActivities] = React.useState<PassActivity[]>([]);
  const [residency, setResidency] = React.useState<PassResidency>('visiting_out_of_state');
  const [kidsUnder12, setKidsUnder12] = React.useState(false);
  const [checked, setChecked] = React.useState<string[]>([]);
  const [readyHouse, setReadyHouse] = React.useState<PassHouse | null>(null);
  const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'manual'>('idle');

  if (house !== seenHouse) {
    setSeenHouse(house);
    if (house) setPicked(house);
  }

  const active = house ?? picked;
  const guide = React.useMemo(
    () => buildUtahPassesGuide({ house: active, activities, residency, kidsUnder12 }),
    [active, activities, residency, kidsUnder12],
  );
  const progress = passProgress(guide.checklist, checked);
  const sheet = React.useMemo(() => formatGroupPassSheet(guide, checked), [guide, checked]);

  React.useEffect(() => {
    const loaded = loadPassChecklist(window.localStorage, active);
    setChecked([...loaded.checked]);
    setReadyHouse(active);
  }, [active]);

  React.useEffect(() => {
    setCopyState('idle');
  }, [sheet]);

  React.useEffect(() => {
    if (copyState === 'idle') return;
    const id = window.setTimeout(() => setCopyState('idle'), 2400);
    return () => window.clearTimeout(id);
  }, [copyState]);

  function toggleActivity(id: PassActivity) {
    setActivities((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      return next.filter((item, index) => next.indexOf(item) === index);
    });
  }

  function onToggle(id: string) {
    setChecked((current) => {
      const next = togglePassCheck(current, id);
      if (readyHouse === active) savePassChecklist(window.localStorage, active, next);
      return next;
    });
  }

  function onReset() {
    const cleared = resetPassChecklist(window.localStorage, active);
    setChecked([...cleared.checked]);
    setReadyHouse(active);
  }

  async function copySheet() {
    const text = sheet;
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
      data-bot="utah-passes-guide"
      data-themes="alpine-pine fresh-snow"
      data-house={active}
      data-residency={residency}
      data-kids={kidsUnder12 ? 'yes' : 'no'}
      data-empty={guide.passes.length === 0 ? 'yes' : 'no'}
      aria-labelledby={titleId}
    >
      <style>{CARD_CSS}</style>
      <p className="passes-kicker">
        <ShieldCheck aria-hidden="true" size={14} />
        Utah pass desk
      </p>
      <h2 id={titleId} className="passes-title font-display">
        Permits, licenses, and timed passes
      </h2>
      <p className="passes-lead" data-bot="utah-passes-house-note">
        {guide.houseLabel}. {guide.houseNote}
      </p>
      <p className="passes-honesty" data-bot="utah-passes-honesty">
        {PASSES_HONESTY}
      </p>
      <hr className="passes-rule" />

      {house ? null : (
        <div className="passes-pills" role="group" aria-label="House">
          {PASS_HOUSES.map((item) => (
            <button
              key={item.id}
              type="button"
              className="passes-chip"
              data-bot={`utah-passes-house-${item.id}`}
              data-pressed={active === item.id ? 'yes' : 'no'}
              aria-pressed={active === item.id}
              onClick={() => setPicked(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      <div className="passes-pills" role="group" aria-label="Planned outings">
        {PASS_ACTIVITIES.map((item) => {
          const on = activities.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className="passes-chip"
              data-bot={`utah-passes-activity-${item.id}`}
              data-pressed={on ? 'yes' : 'no'}
              aria-pressed={on}
              onClick={() => toggleActivity(item.id)}
            >
              {item.label}
              <span className="passes-chip-detail">{item.detail}</span>
            </button>
          );
        })}
      </div>

      <div className="passes-pills" role="group" aria-label="Residency">
        {PASS_RESIDENCIES.map((item) => (
          <button
            key={item.id}
            type="button"
            className="passes-chip"
            data-bot={`utah-passes-residency-${item.id}`}
            data-pressed={residency === item.id ? 'yes' : 'no'}
            aria-pressed={residency === item.id}
            onClick={() => setResidency(item.id)}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          className="passes-chip"
          data-bot="utah-passes-kids"
          data-pressed={kidsUnder12 ? 'yes' : 'no'}
          aria-pressed={kidsUnder12}
          onClick={() => setKidsUnder12((current) => !current)}
        >
          Kids under 12
          <span className="passes-chip-detail">{kidsUnder12 ? 'Joining this stay' : 'Not in this plan'}</span>
        </button>
      </div>

      {guide.passes.length === 0 ? (
        <p className="passes-well passes-honesty" data-bot="utah-passes-empty">
          {PASSES_EMPTY_PLAN}
        </p>
      ) : (
        <div className="passes-stack" data-bot="utah-passes-topics">
          {guide.passes.map((pass) => (
            <article key={pass.id} className="passes-card" data-bot={`utah-passes-topic-${pass.id}`}>
              <p className="passes-kicker-sm">{pass.agency}</p>
              <h3 className="passes-heading font-display">{pass.title}</h3>
              <p className="passes-copy">{pass.summary}</p>
              <p className="passes-copy">{pass.detail}</p>
              <p className="passes-copy">{pass.season}</p>
              {pass.noMinuteNote ? <p className="passes-copy">{pass.noMinuteNote}</p> : null}
              {pass.drives.map((drive) => (
                <p key={`${drive.house}-${drive.pinId}`} className="passes-drive">
                  <MapPin aria-hidden="true" size={12} /> {drive.line}
                </p>
              ))}
              {pass.links.map((item) => (
                <a
                  key={item.href}
                  className="passes-link"
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  data-bot={`utah-passes-link-${pass.id}`}
                >
                  {item.label}
                  <ExternalLink aria-hidden="true" size={12} />
                </a>
              ))}
            </article>
          ))}
        </div>
      )}

      <div className="passes-actions">
        <p
          className="passes-kicker-sm"
          data-bot="utah-passes-progress"
          data-done={progress.done}
          data-total={progress.total}
          data-complete={progress.complete ? 'yes' : 'no'}
        >
          {progress.done} of {progress.total} ready
        </p>
        <button type="button" className="passes-reset" data-bot="utah-passes-reset" onClick={onReset}>
          <RotateCcw aria-hidden="true" size={14} />
          Reset checks
        </button>
      </div>

      <div className="passes-stack" data-bot="utah-passes-checklist" role="list">
        {guide.checklist.map((item) => {
          const on = checked.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              role="checkbox"
              className="passes-check"
              data-bot={`utah-passes-check-${item.id}`}
              data-activity={item.activity}
              data-checked={on ? 'yes' : 'no'}
              aria-checked={on}
              onClick={() => onToggle(item.id)}
            >
              <span aria-hidden="true">{on ? '✓' : '○'}</span>
              <span>
                <span className="passes-check-label">{item.label}</span>
                <span className="passes-check-detail">{item.detail}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="passes-stack">
        <button type="button" className="passes-copy-btn" data-bot="utah-passes-copy" onClick={() => void copySheet()}>
          {copyState === 'copied' ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}
          {copyState === 'copied' ? 'Copied' : 'Copy prep sheet'}
        </button>
        <p data-bot="utah-passes-copy-note" aria-live="polite">
          {copyState === 'manual' ? 'The prep sheet is selected in the box below.' : 'Copy the group pass sheet into your notes.'}
        </p>
        <textarea
          ref={sheetRef}
          className="passes-sheet"
          data-bot="utah-passes-sheet"
          readOnly
          value={sheet}
          aria-label="Group pass and reservation prep sheet"
        />
      </div>
    </section>
  );
}
