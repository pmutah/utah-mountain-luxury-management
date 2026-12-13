import { useMemo, useState, type CSSProperties } from 'react';
import { Printer } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  BINDER_HOUSES,
  BINDER_STYLES,
  RIVER_WINGS,
  buildWelcomeBinder,
  readStayToken,
  type BinderStyleId,
  type RiverWingMode,
} from '../lib/welcome-binder';

const STUDIO_CSS = `
[data-bot="welcome-binder-studio"] {
  color: var(--uml-ink);
}
[data-bot="welcome-binder-studio"] .wb-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1rem;
}
@media (min-width: 860px) {
  [data-bot="welcome-binder-studio"] .wb-grid {
    grid-template-columns: 1fr 1fr;
  }
}
[data-bot="welcome-binder-studio"] .wb-card {
  background: var(--wb-paper);
  color: var(--wb-ink);
  border: 1px solid var(--wb-gold);
  border-radius: 1.25rem;
  padding: 1.25rem 1.35rem 1.15rem;
  break-inside: avoid;
  page-break-inside: avoid;
}
[data-bot="welcome-binder-studio"] .wb-card[data-kind="bedside"] {
  grid-column: 1 / -1;
}
[data-bot="welcome-binder-studio"] .wb-brand,
[data-bot="welcome-binder-studio"] .wb-kicker {
  color: var(--wb-gold);
  font-size: 10px;
  letter-spacing: 0.22em;
  text-transform: uppercase;
}
[data-bot="welcome-binder-studio"] .wb-card h3 {
  font-family: "Cormorant Garamond", ui-serif, Georgia, serif;
  font-weight: 500;
  font-size: 1.85rem;
  line-height: 1.1;
  margin-top: 0.2rem;
}
[data-bot="welcome-binder-studio"] .wb-card h4 {
  margin-top: 0.85rem;
  font-size: 0.72rem;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--wb-gold);
}
[data-bot="welcome-binder-studio"] .wb-card ul {
  margin: 0.35rem 0 0;
  padding-left: 1.1rem;
}
[data-bot="welcome-binder-studio"] .wb-card li + li {
  margin-top: 0.28rem;
}
[data-bot="welcome-binder-studio"] .wb-card li,
[data-bot="welcome-binder-studio"] .wb-note {
  font-size: 0.84rem;
  line-height: 1.45;
}
[data-bot="welcome-binder-studio"] .wb-note {
  margin-top: 0.9rem;
  padding-top: 0.7rem;
  border-top: 1px solid var(--wb-gold);
}
[data-bot="welcome-binder-studio"] .wb-qr {
  margin-top: 0.9rem;
  display: inline-block;
  max-width: 100%;
  background: #fff;
  border: 1px solid var(--wb-gold);
  padding: 0.45rem 0.45rem 0.35rem;
}
[data-bot="welcome-binder-studio"] .wb-qr svg {
  display: block;
  width: 8.75rem;
  height: auto;
}
[data-bot="welcome-binder-studio"] .wb-qr figcaption {
  margin-top: 0.35rem;
  max-width: 16rem;
  font-size: 0.68rem;
  line-height: 1.35;
  word-break: break-all;
  color: var(--wb-ink);
}
@media print {
  @page {
    size: letter;
    margin: 0.5in;
  }
  [data-bot="welcome-binder-studio"] {
    background: var(--wb-paper) !important;
    color: var(--wb-ink) !important;
    border: none !important;
    box-shadow: none !important;
    padding: 0 !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  [data-bot="welcome-binder-studio"] [data-print-hide] {
    display: none !important;
  }
  [data-bot="welcome-binder-studio"] .wb-grid {
    display: grid !important;
    grid-template-columns: 1fr 1fr !important;
    gap: 0.32in !important;
  }
  [data-bot="welcome-binder-studio"] .wb-card {
    border-radius: 0 !important;
    box-shadow: none !important;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  [data-bot="welcome-binder-studio"] .wb-card h3 {
    font-size: 22pt;
  }
  [data-bot="welcome-binder-studio"] .wb-card li,
  [data-bot="welcome-binder-studio"] .wb-note {
    font-size: 10.5pt;
  }
}
`;

function chipClass(active: boolean, disabled = false): string {
  if (disabled) {
    return 'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs text-[var(--uml-muted)] opacity-45';
  }
  return active
    ? 'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs font-semibold text-[var(--uml-gold-ink)]'
    : 'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs text-[var(--uml-muted)] hover:text-[var(--uml-ink)]';
}

export function WelcomeBinderStudio() {
  const [house, setHouse] = useState<HouseId>('river');
  const [wing, setWing] = useState<RiverWingMode>('whole');
  const [styleId, setStyleId] = useState<BinderStyleId>('alpine');
  const [token, setToken] = useState('');

  const binder = useMemo(
    () => buildWelcomeBinder({ house, wing, style: styleId, stayToken: token }),
    [house, wing, styleId, token],
  );
  const styleMeta = BINDER_STYLES.find((item) => item.id === binder.style) ?? BINDER_STYLES[0];
  const theme = {
    '--wb-ink': styleMeta.ink,
    '--wb-gold': styleMeta.gold,
    '--wb-paper': styleMeta.paper,
  } as CSSProperties;
  const accepted = readStayToken(token);
  const tokenRejected = token.trim().length > 0 && !accepted;

  function onPrint() {
    window.print();
  }

  return (
    <section
      className="uml-panel rounded-3xl p-5 sm:p-6"
      style={theme}
      data-bot="welcome-binder-studio"
      data-house={binder.house}
      data-wing={binder.wing ?? 'none'}
      data-style={binder.style}
      data-heat={binder.heat.join(' ') || 'none'}
      data-cards={binder.cards.map((card) => card.kind).join(' ')}
      data-token={accepted ? 'set' : 'open'}
    >
      <style>{STUDIO_CSS}</style>
      <form
        data-print-hide
        onSubmit={(event) => {
          event.preventDefault();
          onPrint();
        }}
      >
        <header>
          <p className="uml-kicker">Utah Mountain Luxury</p>
          <h2 className="font-display mt-1 text-3xl">Printable welcome binder</h2>
          <p className="mt-1 max-w-2xl text-sm text-[var(--uml-muted)]">
            Bedside cards from the published guide. Live codes stay in the guest&apos;s time-gated stay link. Print, or choose Save as PDF in the print dialog.
          </p>
        </header>

        <fieldset className="mt-4 border-0 p-0">
          <legend className="uml-kicker">House</legend>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="House">
            {BINDER_HOUSES.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={house === item.id}
                data-bot={`welcome-binder-house-${item.id}`}
                className={chipClass(house === item.id)}
                onClick={() => setHouse(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="mt-4 border-0 p-0" disabled={house !== 'river'}>
          <legend className="uml-kicker">River wing</legend>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="River wing">
            {RIVER_WINGS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={binder.wing === item.id}
                disabled={house !== 'river'}
                title={house === 'river' ? item.label : 'Wings are the River House only.'}
                data-bot={`welcome-binder-wing-${item.id}`}
                className={chipClass(binder.wing === item.id, house !== 'river')}
                onClick={() => setWing(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          {house !== 'river' ? (
            <p className="mt-2 text-xs text-[var(--uml-muted)]">This house prints as one place.</p>
          ) : null}
        </fieldset>

        <fieldset className="mt-4 border-0 p-0">
          <legend className="uml-kicker">Card style</legend>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Card style">
            {BINDER_STYLES.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={styleId === item.id}
                data-bot={`welcome-binder-style-${item.id}`}
                className={chipClass(styleId === item.id)}
                onClick={() => setStyleId(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="mt-4 block max-w-md text-xs text-[var(--uml-muted)]" htmlFor="welcome-binder-token">
          Guest stay token
          <input
            id="welcome-binder-token"
            data-bot="welcome-binder-token"
            value={token}
            autoComplete="off"
            spellCheck={false}
            maxLength={80}
            placeholder="Optional stay link"
            onChange={(event) => setToken(event.target.value)}
            className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
          />
        </label>
        {tokenRejected ? (
          <p className="mt-2 text-xs text-[var(--uml-muted)]" data-bot="welcome-binder-token-note">
            That entry was not added. The mark points at the stay app.
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" data-bot="welcome-binder-print" className="uml-gold-btn inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs uppercase tracking-[0.14em]">
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print / Save PDF
          </button>
          <p className="text-xs text-[var(--uml-muted)]">The dialog can save a PDF of these cards.</p>
        </div>
      </form>

      <div className="wb-grid mt-5" data-bot="welcome-binder-sheet">
        {binder.cards.map((card) => (
          <article key={card.kind} className="wb-card" data-kind={card.kind} data-bot={`welcome-binder-card-${card.kind}`}>
            <p className="wb-brand">Utah Mountain Luxury</p>
            <p className="wb-kicker mt-2">{card.kicker}</p>
            <h3>{card.title}</h3>
            {card.sections.map((section) => (
              <section key={section.heading}>
                <h4>{section.heading}</h4>
                <ul>
                  {section.lines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </section>
            ))}
            {card.qrUrl ? (
              <figure className="wb-qr" data-bot="welcome-binder-qr" aria-label="Scan for the private stay app and Ask Nora">
                {card.qrSvg ? <div dangerouslySetInnerHTML={{ __html: card.qrSvg }} /> : null}
                <figcaption>{card.qrUrl}</figcaption>
              </figure>
            ) : null}
            <p className="wb-note" data-bot={card.kind === 'bedside' ? 'welcome-binder-stay-note' : undefined}>
              {card.footnote}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
