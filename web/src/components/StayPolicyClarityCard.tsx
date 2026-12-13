import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import { policyClarity, type PolicyTopicId } from '../lib/policy-clarity';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const CARD_CSS = `
[data-bot="stay-policy-clarity-card"] {
  color: var(--uml-ink);
  background:
    linear-gradient(180deg, var(--uml-bg-glow), transparent 180px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  border-radius: 28px;
  box-shadow: var(--uml-shadow);
  padding: 1.5rem 1.35rem 1.35rem;
}
[data-bot="stay-policy-clarity-card"] .stay-policy-kicker {
  margin: 0;
  font-size: 10px;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--uml-gold);
}
[data-bot="stay-policy-clarity-card"] .stay-policy-title {
  margin: 0.35rem 0 0;
  font-family: "Cormorant Garamond", ui-serif, Georgia, serif;
  font-weight: 500;
  font-size: clamp(2rem, 4vw, 3.15rem);
  line-height: 0.95;
  color: var(--uml-ink);
}
[data-bot="stay-policy-clarity-card"] .stay-policy-scope {
  margin: 0.55rem 0 0;
  color: var(--uml-muted);
  font-size: 0.95rem;
}
[data-bot="stay-policy-clarity-card"] .stay-policy-rule {
  height: 1px;
  margin: 1rem 0 0.9rem;
  border: 0;
  background: linear-gradient(90deg, var(--uml-gold), transparent 80%);
}
[data-bot="stay-policy-clarity-card"] .stay-policy-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
[data-bot="stay-policy-clarity-card"] .stay-policy-chip {
  min-height: 36px;
  padding: 0.35rem 0.8rem;
  border-radius: 999px;
  border: 1px solid var(--uml-line);
  background: transparent;
  color: var(--uml-muted);
  font-size: 11px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  cursor: pointer;
}
[data-bot="stay-policy-clarity-card"] .stay-policy-chip[aria-selected="true"] {
  background: var(--uml-gold);
  border-color: var(--uml-gold);
  color: var(--uml-gold-ink);
}
[data-bot="stay-policy-clarity-card"] .stay-policy-deck {
  display: grid;
  gap: 0.55rem;
  margin-top: 0.9rem;
}
[data-bot="stay-policy-clarity-card"] .stay-policy-card {
  border: 1px solid var(--uml-line);
  border-radius: 18px;
  background: var(--uml-surface-2);
  overflow: hidden;
}
[data-bot="stay-policy-clarity-card"] .stay-policy-card[data-open="yes"] {
  border-color: var(--uml-gold);
  box-shadow: inset 3px 0 0 var(--uml-gold);
}
[data-bot="stay-policy-clarity-card"] .stay-policy-toggle {
  display: flex;
  width: 100%;
  align-items: baseline;
  gap: 0.75rem;
  padding: 0.85rem 1rem;
  border: 0;
  background: transparent;
  color: var(--uml-ink);
  text-align: left;
  cursor: pointer;
}
[data-bot="stay-policy-clarity-card"] .stay-policy-pill {
  flex: none;
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--uml-glacier);
}
[data-bot="stay-policy-clarity-card"] .stay-policy-card[data-open="yes"] .stay-policy-pill {
  color: var(--uml-gold);
}
[data-bot="stay-policy-clarity-card"] .stay-policy-question {
  font-family: "Cormorant Garamond", ui-serif, Georgia, serif;
  font-size: 1.35rem;
  line-height: 1.15;
}
[data-bot="stay-policy-clarity-card"] .stay-policy-points {
  margin: 0;
  padding: 0 1rem 1rem 1.15rem;
  display: grid;
  gap: 0.45rem;
  color: var(--uml-ink);
  font-size: 0.94rem;
  line-height: 1.45;
}
[data-bot="stay-policy-clarity-card"] .stay-policy-points li::marker {
  color: var(--uml-gold);
}
[data-bot="stay-policy-clarity-card"] .stay-policy-forward {
  margin-top: 1rem;
  padding: 1rem;
  border-radius: 18px;
  border: 1px solid var(--uml-line);
  background: var(--uml-bg);
}
[data-bot="stay-policy-clarity-card"] .stay-policy-forward-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}
[data-bot="stay-policy-clarity-card"] .stay-policy-forward h3 {
  margin: 0;
  font-family: "Cormorant Garamond", ui-serif, Georgia, serif;
  font-size: 1.6rem;
  font-weight: 500;
  color: var(--uml-ink);
}
[data-bot="stay-policy-clarity-card"] .stay-policy-copy {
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
[data-bot="stay-policy-clarity-card"] .stay-policy-copy-note {
  margin: 0.55rem 0 0;
  color: var(--uml-muted);
  font-size: 0.85rem;
}
[data-bot="stay-policy-clarity-card"] .stay-policy-summary {
  margin: 0.75rem 0 0;
  max-height: 16rem;
  overflow: auto;
  white-space: pre-wrap;
  font-family: Outfit, ui-sans-serif, system-ui, sans-serif;
  font-size: 0.82rem;
  line-height: 1.45;
  color: var(--uml-muted);
}
[data-bot="stay-policy-clarity-card"] button:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="stay-policy-clarity-card"] button {
    transition: none !important;
  }
}
@media print {
  [data-bot="stay-policy-clarity-card"] .stay-policy-controls {
    display: none !important;
  }
  [data-bot="stay-policy-clarity-card"] .stay-policy-summary {
    max-height: none;
    overflow: visible;
    color: black;
  }
  [data-bot="stay-policy-clarity-card"] {
    box-shadow: none !important;
    background: white !important;
    color: black !important;
  }
}
`;

export function StayPolicyClarityCard({ house }: { house: HouseId | 'together' }) {
  const brief = useMemo(() => policyClarity(house), [house]);
  const [open, setOpen] = useState<PolicyTopicId>('hold');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const summaryRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    setCopyState('idle');
  }, [house, brief.familySummary]);

  async function copySummary() {
    const text = brief.familySummary;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        setCopyState('copied');
        return;
      }
    } catch {
      // The browser blocked the clipboard. Select the summary so it can still be copied.
    }
    const node = summaryRef.current;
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

  const active = brief.topics.find((item) => item.id === open) ?? brief.topics[0];

  return (
    <section className="stay-policy-clarity" data-bot="stay-policy-clarity-card" data-house={house} data-topic={open}>
      <style>{CARD_CSS}</style>
      <p className="stay-policy-kicker">Direct stay</p>
      <h2 className="stay-policy-title">House rules before you hold</h2>
      <p className="stay-policy-scope">{brief.title}</p>
      <hr className="stay-policy-rule" />
      <div className="stay-policy-controls">
        <div className="stay-policy-pills" role="tablist" aria-label="Organizer questions">
          {brief.topics.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={open === item.id}
              className="stay-policy-chip"
              data-bot={`stay-policy-pill-${item.id}`}
              onClick={() => setOpen(item.id)}
            >
              {item.pill}
            </button>
          ))}
        </div>
        <div className="stay-policy-deck">
          {brief.topics.map((item) => {
            const expanded = item.id === active?.id;
            return (
              <article key={item.id} className="stay-policy-card" data-bot={`stay-policy-topic-${item.id}`} data-open={expanded ? 'yes' : 'no'}>
                <button
                  type="button"
                  className="stay-policy-toggle"
                  aria-expanded={expanded}
                  data-bot={`stay-policy-toggle-${item.id}`}
                  onClick={() => setOpen(item.id)}
                >
                  <span className="stay-policy-pill">{item.pill}</span>
                  <span className="stay-policy-question">{item.question}</span>
                </button>
                {expanded ? (
                  <ul className="stay-policy-points" data-bot={`stay-policy-answer-${item.id}`}>
                    {item.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                ) : null}
              </article>
            );
          })}
        </div>
      </div>
      <div className="stay-policy-forward">
        <div className="stay-policy-forward-head">
          <h3>Group Organizer House-Rules Summary</h3>
          <button
            type="button"
            className="stay-policy-copy"
            data-bot="stay-policy-copy-summary"
            data-copied={copyState === 'copied' ? 'yes' : 'no'}
            onClick={() => void copySummary()}
          >
            {copyState === 'copied' ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}
            {copyState === 'copied' ? 'Copied' : 'Copy Family Summary'}
          </button>
        </div>
        {copyState === 'manual' ? (
          <p className="stay-policy-copy-note" data-bot="stay-policy-copy-fallback">
            The summary is selected. Copy it from the panel.
          </p>
        ) : (
          <p className="stay-policy-copy-note">Forward this to the family before arrival.</p>
        )}
        <pre className="stay-policy-summary" data-bot="stay-policy-family-summary" tabIndex={0} ref={summaryRef}>
          {brief.familySummary}
        </pre>
      </div>
    </section>
  );
}
