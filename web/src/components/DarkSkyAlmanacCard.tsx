import { useEffect, useMemo, useState } from 'react';
import { Copy, Moon } from 'lucide-react';
import {
  ALMANAC_HOUSES,
  HOUSE_LABEL,
  buildCanyonStargazingCard,
  formatIllumination,
  localDateIso,
} from '../lib/dark-sky-almanac';
import type { HouseId } from '../lib/market/types';

/**
 * Alpine Pine reads the tokens on :root.
 * Fresh Snow reads the same tokens on html[data-theme="snow"].
 * The moon disc stays a dark orb so the phase reads on both themes.
 */
const CARD_CSS = `
[data-bot="dark-sky-almanac-card"] {
  color: var(--uml-ink);
  background:
    radial-gradient(80% 50% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
html[data-theme="snow"] [data-bot="dark-sky-almanac-card"] {
  color: var(--uml-ink);
  background:
    radial-gradient(80% 50% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
}
[data-bot="dark-sky-almanac-card"] .dark-sky-well {
  background: var(--uml-surface-2);
  border: 1px solid var(--uml-line);
}
[data-bot="dark-sky-almanac-card"] .dark-sky-disc {
  background: #070b12;
  border: 1px solid var(--uml-line);
}
[data-bot="dark-sky-almanac-card"] a:focus-visible,
[data-bot="dark-sky-almanac-card"] button:focus-visible,
[data-bot="dark-sky-almanac-card"] input:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="dark-sky-almanac-card"] button,
  [data-bot="dark-sky-almanac-card"] input {
    transition: none;
  }
}
`;

function chipClass(active: boolean): string {
  return active
    ? 'min-h-[44px] rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]'
    : 'min-h-[44px] rounded-full border border-[var(--uml-line)] bg-transparent px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]';
}

/**
 * Night-sky card for one house. The date picker recomputes the moon disc,
 * the seasonal constellations, and the copyable Canyon Stargazing Card.
 */
export function DarkSkyAlmanacCard({ house, dateIso }: { house?: HouseId; dateIso?: string }) {
  const [picked, setPicked] = useState<HouseId>(house ?? 'river');
  const [day, setDay] = useState(() => (dateIso && /^\d{4}-\d{2}-\d{2}$/.test(dateIso) ? dateIso : localDateIso()));
  const [checked, setChecked] = useState<string[]>([]);
  const [copyState, setCopyState] = useState<string | null>(null);

  useEffect(() => {
    if (house) setPicked(house);
  }, [house]);

  useEffect(() => {
    if (dateIso && /^\d{4}-\d{2}-\d{2}$/.test(dateIso)) setDay(dateIso);
  }, [dateIso]);

  const card = useMemo(
    () => buildCanyonStargazingCard({ house: picked, dateIso: day, checkedIds: checked }),
    [picked, day, checked],
  );

  useEffect(() => {
    setChecked((current) => (current.length === 0 ? current : []));
  }, [picked, card.season]);

  function toggleStar(id: string) {
    setCopyState(null);
    setChecked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function copyCard() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('copy unavailable');
      await navigator.clipboard.writeText(card.text);
      setCopyState('Copied. Paste the Canyon Stargazing Card into a note.');
    } catch {
      setCopyState('Copy did not run. Select the card below and copy it from there.');
    }
  }

  return (
    <section
      id="dark-sky-almanac-card"
      data-bot="dark-sky-almanac-card"
      data-house={card.house}
      data-date={card.dateIso}
      data-phase={card.phase}
      data-season={card.season}
      data-rating={card.rating}
      data-illumination={card.illumination}
      className="overflow-hidden rounded-[28px] text-[var(--uml-ink)]"
      aria-labelledby="dark-sky-almanac-title"
    >
      <style>{CARD_CSS}</style>
      <div className="border-b border-[var(--uml-line)] px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-xl">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">
              <Moon className="h-3.5 w-3.5" aria-hidden />
              Provo Canyon dark sky
            </div>
            <h2 id="dark-sky-almanac-title" className="font-display mt-2 text-4xl leading-tight text-[var(--uml-ink)] sm:text-5xl">
              Canyon Stargazing Card
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="dark-sky-house-name">
              {card.houseName}
            </p>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="dark-sky-setting">
              {card.setting}
            </p>
          </div>
          <div className="dark-sky-disc flex flex-col items-center rounded-[28px] px-4 py-4">
            <svg
              viewBox="0 0 100 100"
              className="h-28 w-28"
              role="img"
              aria-label={`${card.phase}, ${formatIllumination(card.illumination)} percent illuminated`}
              data-bot="dark-sky-moon"
              data-phase={card.phase}
              data-illumination={card.illumination}
              data-waxing={card.waxing ? 'yes' : 'no'}
              data-age={card.ageDays.toFixed(2)}
            >
              <circle cx="50" cy="50" r="46" fill="#070b12" />
              <path d={card.litPath} fill="#f3ead2" />
              <circle cx="50" cy="50" r="46" fill="none" stroke="var(--uml-gold)" strokeWidth="1.5" />
            </svg>
            <p className="mt-3 text-center text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">
              {card.phase}
            </p>
          </div>
        </div>
      </div>

      <div className="px-5 py-6 sm:px-8">
        {house ? null : (
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="House">
            {ALMANAC_HOUSES.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={picked === id}
                data-bot="dark-sky-house"
                data-house={id}
                className={chipClass(picked === id)}
                onClick={() => {
                  setCopyState(null);
                  setPicked(id);
                }}
              >
                {HOUSE_LABEL[id]}
              </button>
            ))}
          </div>
        )}

        <label className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]" htmlFor="dark-sky-date">
          Night of
        </label>
        <input
          id="dark-sky-date"
          type="date"
          value={day}
          data-bot="dark-sky-date"
          className="dark-sky-well mt-2 min-h-[44px] rounded-2xl px-3 text-sm text-[var(--uml-ink)]"
          onChange={(event) => {
            const next = event.target.value;
            if (!/^\d{4}-\d{2}-\d{2}$/.test(next)) return;
            setCopyState(null);
            setDay(next);
          }}
        />
        <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="dark-sky-date-label">
          {card.dateLabel}
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-3" data-bot="dark-sky-readout">
          <p className="dark-sky-well rounded-2xl px-4 py-3 text-sm text-[var(--uml-ink)]">
            <span className="block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-gold)]">Illumination</span>
            {formatIllumination(card.illumination)}%
          </p>
          <p className="dark-sky-well rounded-2xl px-4 py-3 text-sm text-[var(--uml-ink)]" data-bot="dark-sky-rating" data-rating={card.rating}>
            <span className="block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-gold)]">Rating</span>
            {card.rating}
          </p>
          <p className="dark-sky-well rounded-2xl px-4 py-3 text-sm text-[var(--uml-ink)]">
            <span className="block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-gold)]">Season</span>
            {card.seasonLabel}
          </p>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="dark-sky-limb">
          {card.limbNote}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="dark-sky-weather">
          {card.weatherNote}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">{card.ratingDetail}</p>

        <fieldset className="mt-6 border-0 p-0">
          <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">
            {card.seasonLabel} constellations
          </legend>
          <ul className="mt-3 grid gap-3 md:grid-cols-2">
            {card.constellations.map((star) => (
              <li key={star.id}>
                <label
                  className="dark-sky-well flex h-full cursor-pointer gap-3 rounded-2xl px-4 py-3 text-sm text-[var(--uml-ink)]"
                  data-bot="dark-sky-constellation"
                  data-constellation={star.id}
                  data-highlighted={star.highlighted ? 'yes' : 'no'}
                >
                  <input
                    type="checkbox"
                    checked={checked.includes(star.id)}
                    onChange={() => toggleStar(star.id)}
                    data-bot={`dark-sky-check-${star.id}`}
                    className="mt-1 accent-[var(--uml-gold)]"
                  />
                  <span>
                    <span className="block font-semibold">{star.name}</span>
                    <span className="mt-1 block leading-relaxed text-[var(--uml-muted)]">{star.note}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>

        <p className="mt-6 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="dark-sky-viewing-tip">
          {card.viewingTip}
        </p>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {card.spots.map((spot) => (
            <article
              key={spot.id}
              data-bot="dark-sky-spot"
              data-spot={spot.id}
              data-house={spot.house}
              className="dark-sky-well rounded-2xl px-4 py-3"
            >
              <h3 className="text-sm font-semibold text-[var(--uml-ink)]">{spot.name}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">{spot.detail}</p>
            </article>
          ))}
        </div>

        <p
          className="dark-sky-well mt-4 rounded-2xl px-4 py-3 text-sm leading-relaxed text-[var(--uml-ink)]"
          data-bot="dark-sky-quiet"
        >
          {card.quietNote}
        </p>
        <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="dark-sky-geography">
          {card.geography}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-bot="dark-sky-copy"
            onClick={() => void copyCard()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)]"
          >
            <Copy className="h-4 w-4" aria-hidden />
            Copy Card
          </button>
          <span className="text-xs text-[var(--uml-muted)]">
            {checked.length > 0
              ? `${checked.length} checked for the card.`
              : 'Nothing checked, so the copy includes every constellation this season.'}
          </span>
        </div>
        {copyState ? (
          <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="dark-sky-copy-status" aria-live="polite">
            {copyState}
          </p>
        ) : null}
        <pre
          data-bot="dark-sky-card-text"
          className="dark-sky-well mt-4 max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl p-4 text-xs leading-relaxed text-[var(--uml-ink)]"
        >
          {card.text}
        </pre>
      </div>
    </section>
  );
}
