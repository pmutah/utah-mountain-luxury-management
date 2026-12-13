import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { MOBILITY_LENSES, mobilityBrief, type MobilityLensId, type MobilityScope } from '../lib/mobility-planner';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const CARD_CSS = `
[data-bot="accessibility-guide-card"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  border-radius: 28px;
  box-shadow: var(--uml-shadow);
  padding: 1.5rem 1.35rem 1.35rem;
}
[data-bot="accessibility-guide-card"] .access-kicker {
  margin: 0;
  font-size: 10px;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--uml-gold);
}
[data-bot="accessibility-guide-card"] .access-title {
  margin: 0.35rem 0 0;
  font-family: "Cormorant Garamond", ui-serif, Georgia, serif;
  font-weight: 500;
  font-size: clamp(2rem, 4vw, 3.15rem);
  line-height: 0.95;
  color: var(--uml-ink);
}
[data-bot="accessibility-guide-card"] .access-scope,
[data-bot="accessibility-guide-card"] .access-summary {
  margin: 0.55rem 0 0;
  max-width: 42rem;
  color: var(--uml-muted);
  font-size: 0.95rem;
  line-height: 1.5;
}
[data-bot="accessibility-guide-card"] .access-honesty {
  margin: 0.75rem 0 0;
  max-width: 42rem;
  color: var(--uml-ink);
  font-size: 0.92rem;
  line-height: 1.5;
}
[data-bot="accessibility-guide-card"] .access-rule {
  height: 1px;
  margin: 1rem 0 0.9rem;
  border: 0;
  background: linear-gradient(90deg, var(--uml-gold), transparent 80%);
}
[data-bot="accessibility-guide-card"] .access-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
[data-bot="accessibility-guide-card"] .access-chip {
  min-height: 36px;
  padding: 0.35rem 0.8rem;
  border-radius: 999px;
  border: 1px solid var(--uml-line);
  background: transparent;
  color: var(--uml-muted);
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  cursor: pointer;
}
[data-bot="accessibility-guide-card"] .access-chip[aria-selected="true"] {
  background: var(--uml-gold);
  border-color: var(--uml-gold);
  color: var(--uml-gold-ink);
}
[data-bot="accessibility-guide-card"] .access-houses {
  display: grid;
  gap: 0.75rem;
  margin-top: 0.9rem;
}
@media (min-width: 800px) {
  [data-bot="accessibility-guide-card"] .access-houses[data-count="2"],
  [data-bot="accessibility-guide-card"] .access-houses[data-count="3"],
  [data-bot="accessibility-guide-card"] .access-houses[data-count="4"] {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
[data-bot="accessibility-guide-card"] .access-house {
  border: 1px solid var(--uml-line);
  border-radius: 18px;
  background: var(--uml-surface-2);
  padding: 0.9rem 1rem 1rem;
}
[data-bot="accessibility-guide-card"] .access-house h3 {
  margin: 0.2rem 0 0;
  font-family: "Cormorant Garamond", ui-serif, Georgia, serif;
  font-size: 1.55rem;
  font-weight: 500;
  line-height: 1.1;
  color: var(--uml-ink);
}
[data-bot="accessibility-guide-card"] .access-pill {
  margin: 0;
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--uml-glacier);
}
[data-bot="accessibility-guide-card"] .access-points,
[data-bot="accessibility-guide-card"] .access-gaps {
  margin: 0.7rem 0 0;
  padding: 0 0 0 1.1rem;
  display: grid;
  gap: 0.4rem;
  color: var(--uml-ink);
  font-size: 0.92rem;
  line-height: 1.45;
}
[data-bot="accessibility-guide-card"] .access-points li::marker,
[data-bot="accessibility-guide-card"] .access-gaps li::marker {
  color: var(--uml-gold);
}
[data-bot="accessibility-guide-card"] .access-gaps {
  color: var(--uml-muted);
}
[data-bot="accessibility-guide-card"] .access-forward {
  margin-top: 1rem;
  padding: 1rem;
  border-radius: 18px;
  border: 1px solid var(--uml-line);
  background: var(--uml-bg);
}
[data-bot="accessibility-guide-card"] .access-forward-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}
[data-bot="accessibility-guide-card"] .access-forward h3 {
  margin: 0;
  font-family: "Cormorant Garamond", ui-serif, Georgia, serif;
  font-size: 1.6rem;
  font-weight: 500;
  color: var(--uml-ink);
}
[data-bot="accessibility-guide-card"] .access-copy {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 40px;
  padding: 0.45rem 0.9rem;
  border: 0;
  border-radius: 999px;
  background: var(--uml-gold);
  color: var(--uml-gold-ink);
  font-size: 12px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  cursor: pointer;
}
[data-bot="accessibility-guide-card"] .access-copy-note {
  margin: 0.55rem 0 0;
  color: var(--uml-muted);
  font-size: 0.85rem;
}
[data-bot="accessibility-guide-card"] .access-note {
  margin: 0.75rem 0 0;
  max-height: 16rem;
  overflow: auto;
  white-space: pre-wrap;
  font-family: Outfit, ui-sans-serif, system-ui, sans-serif;
  font-size: 0.82rem;
  line-height: 1.45;
  color: var(--uml-muted);
}
[data-bot="accessibility-guide-card"] button:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="accessibility-guide-card"] button {
    transition: none !important;
  }
}
@media print {
  [data-bot="accessibility-guide-card"] .access-pills,
  [data-bot="accessibility-guide-card"] .access-copy {
    display: none !important;
  }
  [data-bot="accessibility-guide-card"] .access-note {
    max-height: none;
    overflow: visible;
    color: black;
  }
  [data-bot="accessibility-guide-card"] {
    box-shadow: none !important;
    background: white !important;
    color: black !important;
  }
}
`;

export function AccessibilityGuideCard({ house }: { house?: MobilityScope }) {
  const brief = useMemo(() => mobilityBrief(house), [house]);
  const [lens, setLens] = useState<MobilityLensId>('grandparents-stairs');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const noteRef = useRef<HTMLPreElement>(null);
  const active = brief.lenses.find((item) => item.id === lens) ?? brief.lenses[0];

  useEffect(() => {
    setCopyState('idle');
  }, [house, brief.note]);

  async function copyNote() {
    const text = brief.note;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        setCopyState('copied');
        return;
      }
    } catch {
      // The browser blocked the clipboard. Select the note so it can still be copied.
    }
    const node = noteRef.current;
    if (!node) {
      setCopyState('manual');
      return;
    }
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(node);
    selection?.removeAllRanges();
    selection?.addRange(range);
    setCopyState('manual');
  }

  return (
    <section
      data-bot="accessibility-guide-card"
      data-house={house ?? 'portfolio'}
      data-lens={lens}
      aria-labelledby="accessibility-guide-title"
    >
      <style>{CARD_CSS}</style>
      <p className="access-kicker">Multi-generational comfort</p>
      <h2 id="accessibility-guide-title" className="access-title">
        Family mobility and stroller readiness
      </h2>
      <p className="access-scope" data-bot="accessibility-stay-label">
        {brief.stayLabel}
      </p>
      <p className="access-honesty" data-bot="accessibility-ada-honesty">
        {brief.honesty}
      </p>
      <p className="access-honesty" data-bot="accessibility-ask-nora">
        {brief.askNora}
      </p>
      <hr className="access-rule" />
      <div className="access-pills" role="tablist" aria-label="Mobility lenses">
        {MOBILITY_LENSES.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`accessibility-tab-${item.id}`}
            aria-selected={lens === item.id}
            aria-controls={`accessibility-panel-${item.id}`}
            className="access-chip"
            data-bot={`accessibility-lens-${item.id}`}
            onClick={() => setLens(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {active ? (
        <div
          role="tabpanel"
          id={`accessibility-panel-${active.id}`}
          aria-labelledby={`accessibility-tab-${active.id}`}
          data-bot={`accessibility-panel-${active.id}`}
        >
          <p className="access-summary">{active.summary}</p>
          <div className="access-houses" data-count={active.houses.length}>
            {active.houses.map((houseCard) => (
              <article key={houseCard.id} className="access-house" data-bot={`accessibility-house-${houseCard.id}`}>
                <p className="access-pill">Published house</p>
                <h3>{houseCard.name}</h3>
                <ul className="access-points">
                  {houseCard.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
                {houseCard.gaps.length > 0 ? (
                  <ul className="access-gaps" data-bot={`accessibility-gaps-${houseCard.id}`}>
                    {houseCard.gaps.map((gap) => (
                      <li key={gap}>{gap}</li>
                    ))}
                  </ul>
                ) : null}
              </article>
            ))}
          </div>
        </div>
      ) : null}
      <div className="access-forward">
        <div className="access-forward-head">
          <h3>{brief.note.split('\n')[0]}</h3>
          <button
            type="button"
            className="access-copy"
            data-bot="accessibility-copy-note"
            data-copied={copyState === 'copied' ? 'yes' : 'no'}
            onClick={() => void copyNote()}
          >
            {copyState === 'copied' ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}
            {copyState === 'copied' ? 'Copied' : 'Copy Readiness Note'}
          </button>
        </div>
        {copyState === 'manual' ? (
          <p className="access-copy-note" data-bot="accessibility-copy-fallback">
            The note is selected. Copy it from the panel.
          </p>
        ) : (
          <p className="access-copy-note">Paste this into Nora chat or the family text.</p>
        )}
        <pre className="access-note" data-bot="accessibility-readiness-note" tabIndex={0} ref={noteRef}>
          {brief.note}
        </pre>
      </div>
    </section>
  );
}
