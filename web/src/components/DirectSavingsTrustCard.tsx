import type { HouseId } from '../lib/market/types';
import { directTrustComparison } from '../lib/direct-trust';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens, so the obsidian ground and the gold
 * line swap with the theme instead of a hardcoded hex.
 *
 * Dollar figures render only when a live direct quote is passed in, and then
 * only as the labeled platform-fee illustration from `direct-trust`.
 */
const CARD_CSS = `
[data-bot="direct-savings-trust-card"] {
  box-sizing: border-box;
  color: var(--uml-ink);
  background:
    linear-gradient(180deg, var(--uml-bg-glow), transparent 12rem),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  border-radius: 28px;
  box-shadow: var(--uml-shadow);
  padding: 1.5rem 1.35rem 1.35rem;
  font-family: Outfit, ui-sans-serif, system-ui, sans-serif;
}
[data-bot="direct-savings-trust-card"] * {
  box-sizing: border-box;
}
[data-bot="direct-savings-trust-card"] .dst-kicker {
  margin: 0;
  font-size: 10px;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--uml-gold);
}
[data-bot="direct-savings-trust-card"] .dst-title {
  margin: 0.35rem 0 0;
  font-family: "Cormorant Garamond", ui-serif, Georgia, serif;
  font-weight: 500;
  font-size: clamp(2rem, 4vw, 3.1rem);
  line-height: 0.95;
  color: var(--uml-ink);
}
[data-bot="direct-savings-trust-card"] .dst-scope,
[data-bot="direct-savings-trust-card"] .dst-setting {
  margin: 0.45rem 0 0;
  color: var(--uml-muted);
  font-size: 0.95rem;
  line-height: 1.45;
}
[data-bot="direct-savings-trust-card"] .dst-rule {
  height: 1px;
  margin: 1rem 0;
  border: 0;
  background: linear-gradient(90deg, var(--uml-gold), transparent 12rem);
}
[data-bot="direct-savings-trust-card"] .dst-band {
  padding: 0.95rem 1rem;
  border-radius: 18px;
  border: 1px solid var(--uml-line);
  background: var(--uml-bg);
}
[data-bot="direct-savings-trust-card"] .dst-withheld {
  margin: 0;
  color: var(--uml-ink);
  font-size: 0.95rem;
  line-height: 1.5;
}
[data-bot="direct-savings-trust-card"] .dst-fees {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.55rem;
  margin-top: 0.85rem;
}
[data-bot="direct-savings-trust-card"] .dst-fee {
  min-width: 0;
  padding: 0.7rem 0.75rem 0.8rem;
  border-radius: 14px;
  background: var(--uml-surface-2);
  border: 1px solid var(--uml-line);
}
[data-bot="direct-savings-trust-card"] .dst-fee[data-channel="direct"] {
  border-color: var(--uml-gold);
}
[data-bot="direct-savings-trust-card"] .dst-caption {
  margin: 0;
  color: var(--uml-gold);
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
[data-bot="direct-savings-trust-card"] .dst-amount {
  margin: 0.3rem 0 0;
  color: var(--uml-ink);
  font-family: "Cormorant Garamond", ui-serif, Georgia, serif;
  font-size: 1.7rem;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
[data-bot="direct-savings-trust-card"] .dst-fee[data-channel="airbnb"] .dst-amount,
[data-bot="direct-savings-trust-card"] .dst-fee[data-channel="vrbo"] .dst-amount {
  color: var(--uml-muted);
}
[data-bot="direct-savings-trust-card"] .dst-headline {
  margin: 0.8rem 0 0;
  color: var(--uml-muted);
  font-size: 0.86rem;
  line-height: 1.5;
}
[data-bot="direct-savings-trust-card"] .dst-rows {
  list-style: none;
  margin: 0.9rem 0 0;
  padding: 0;
  display: grid;
  gap: 0.85rem;
}
[data-bot="direct-savings-trust-card"] .dst-rowhead {
  display: flex;
  align-items: baseline;
  gap: 0.65rem;
  margin-bottom: 0.55rem;
}
[data-bot="direct-savings-trust-card"] .dst-index {
  color: var(--uml-gold);
  font-size: 12px;
  letter-spacing: 0.16em;
}
[data-bot="direct-savings-trust-card"] .dst-pillar {
  margin: 0;
  font-family: "Cormorant Garamond", ui-serif, Georgia, serif;
  font-size: 1.45rem;
  font-weight: 500;
  line-height: 1.1;
  color: var(--uml-ink);
}
[data-bot="direct-savings-trust-card"] .dst-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.65rem;
}
[data-bot="direct-savings-trust-card"] .dst-direct,
[data-bot="direct-savings-trust-card"] .dst-ota {
  min-width: 0;
  border-radius: 16px;
  padding: 0.85rem 0.9rem 0.95rem;
}
[data-bot="direct-savings-trust-card"] .dst-direct {
  background: var(--uml-surface-2);
  border: 1px solid var(--uml-gold);
}
[data-bot="direct-savings-trust-card"] .dst-ota {
  background: transparent;
  border: 1px solid var(--uml-line);
}
[data-bot="direct-savings-trust-card"] .dst-col {
  margin: 0;
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}
[data-bot="direct-savings-trust-card"] .dst-direct .dst-col {
  color: var(--uml-gold);
}
[data-bot="direct-savings-trust-card"] .dst-ota .dst-col {
  color: var(--uml-glacier);
}
[data-bot="direct-savings-trust-card"] .dst-copy {
  margin: 0.35rem 0 0;
  color: var(--uml-ink);
  font-size: 0.94rem;
  line-height: 1.5;
}
[data-bot="direct-savings-trust-card"] .dst-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1rem;
  margin-top: 1.1rem;
}
[data-bot="direct-savings-trust-card"] .dst-cta {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0.6rem 1.15rem;
  border-radius: 999px;
  background: var(--uml-gold);
  color: var(--uml-gold-ink);
  text-decoration: none;
  font-size: 0.92rem;
}
[data-bot="direct-savings-trust-card"] .dst-companion {
  color: var(--uml-gold);
  font-size: 0.92rem;
}
[data-bot="direct-savings-trust-card"] .dst-note {
  flex-basis: 100%;
  margin: 0;
  color: var(--uml-muted);
  font-size: 0.86rem;
  line-height: 1.45;
}
[data-bot="direct-savings-trust-card"] a:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
@media (max-width: 800px) {
  [data-bot="direct-savings-trust-card"] .dst-fees,
  [data-bot="direct-savings-trust-card"] .dst-pair {
    grid-template-columns: 1fr;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="direct-savings-trust-card"] * {
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
@media print {
  [data-bot="direct-savings-trust-card"] {
    box-shadow: none;
    background: white;
    color: black;
  }
}
`;

export function DirectSavingsTrustCard({
  house = 'river',
  directQuoteCents = null,
}: {
  house?: HouseId | 'together';
  directQuoteCents?: number | null;
}) {
  const comparison = directTrustComparison(house, directQuoteCents);
  const fee = comparison.fee;

  return (
    <section
      data-bot="direct-savings-trust-card"
      data-house={comparison.scope}
      data-fee={fee ? 'illustrative' : 'withheld'}
      aria-label={`${comparison.kicker}. ${comparison.title}. ${comparison.houseLabel}`}
    >
      <style>{CARD_CSS}</style>
      <p className="dst-kicker">{comparison.kicker}</p>
      <h2 className="dst-title">{comparison.title}</h2>
      <p className="dst-scope">{comparison.houseLabel}</p>
      <p className="dst-setting">{comparison.setting}</p>
      <hr className="dst-rule" />
      <div className="dst-band">
        <p className="dst-withheld" data-bot="direct-savings-fee-withheld">
          {comparison.feeWithheld}
        </p>
        {fee ? (
          <div data-bot="direct-savings-illustrative-fee">
            <div className="dst-fees">
              <div className="dst-fee" data-channel="direct">
                <p className="dst-caption">{fee.quoteCaption}</p>
                <p className="dst-amount">{fee.directQuoteLabel}</p>
              </div>
              <div className="dst-fee" data-channel="airbnb">
                <p className="dst-caption">{fee.airbnbCaption}</p>
                <p className="dst-amount">{fee.airbnbFeeLabel}</p>
              </div>
              <div className="dst-fee" data-channel="vrbo">
                <p className="dst-caption">{fee.vrboCaption}</p>
                <p className="dst-amount">{fee.vrboFeeLabel}</p>
              </div>
            </div>
            <p className="dst-headline">{fee.headline}</p>
          </div>
        ) : null}
      </div>
      <ol className="dst-rows">
        {comparison.pillars.map((pillar, index) => (
          <li key={pillar.id} className="dst-row" data-pillar={pillar.id} data-bot="direct-savings-trust-row">
            <div className="dst-rowhead">
              <span className="dst-index">{String(index + 1).padStart(2, '0')}</span>
              <h3 className="dst-pillar">{pillar.title}</h3>
            </div>
            <div className="dst-pair">
              <article className="dst-direct" data-column="direct">
                <p className="dst-col">{comparison.directLabel}</p>
                <p className="dst-copy">{pillar.direct}</p>
              </article>
              <article className="dst-ota" data-column="ota">
                <p className="dst-col">{comparison.otaLabel}</p>
                <p className="dst-copy">{pillar.ota}</p>
              </article>
            </div>
          </li>
        ))}
      </ol>
      <footer className="dst-footer">
        <a className="dst-cta" href={comparison.href} data-bot="direct-savings-trust-cta">
          Check open dates · Hold with no card
        </a>
        {comparison.companionHref && comparison.companionLabel ? (
          <a className="dst-companion" href={comparison.companionHref} data-bot="direct-savings-trust-companion">
            {comparison.companionLabel}
          </a>
        ) : null}
        <p className="dst-note">{comparison.ctaNote}</p>
      </footer>
    </section>
  );
}
