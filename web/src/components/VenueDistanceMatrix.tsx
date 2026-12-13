import { useState } from 'react';
import { Check, Copy, MapPin, Navigation } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  PLANNING_DISCLAIMER,
  VENUE_CATEGORIES,
  VENUE_HOUSES,
  bestBaseHouse,
  buildShareableItinerary,
  houseExploreHref,
  houseHoldHref,
  rankHousesForVenue,
  venuesForCategory,
  type VenueFilter,
} from '../lib/venue-matrix';
import { HOLD_CTA } from '../lib/luxury-ux-flow';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Drive times stay typical planning figures in both themes.
 */
const MATRIX_CSS = `
/* Alpine Pine: dark tokens on :root. Fresh Snow: light tokens on html[data-theme="snow"]. */
[data-bot="venue-distance-matrix"] {
  color: var(--uml-ink);
  background: var(--uml-card);
}
html[data-theme="snow"] [data-bot="venue-distance-matrix"] .venue-closest {
  box-shadow: inset 0 0 0 1px var(--uml-gold);
  background: color-mix(in srgb, var(--uml-gold) 16%, var(--uml-card));
}
:root:not([data-theme="snow"]) [data-bot="venue-distance-matrix"] .venue-closest {
  box-shadow: inset 0 0 0 1px var(--uml-gold);
  background: color-mix(in srgb, var(--uml-gold) 12%, transparent);
}
[data-bot="venue-distance-matrix"] .venue-row,
[data-bot="venue-distance-matrix"] .venue-panel {
  transition: background-color 160ms ease, opacity 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="venue-distance-matrix"] .venue-row,
  [data-bot="venue-distance-matrix"] .venue-panel,
  [data-bot="venue-distance-matrix"] .venue-chip {
    transition: none !important;
    animation: none !important;
  }
}
`;

function chipClass(active: boolean): string {
  return active
    ? 'venue-chip border-[var(--uml-gold)] bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
    : 'venue-chip border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]';
}

export function VenueDistanceMatrix() {
  const [category, setCategory] = useState<VenueFilter>('all');
  const [trackedCategory, setTrackedCategory] = useState<VenueFilter>(category);
  const [selectedId, setSelectedId] = useState('sundance');
  const [house, setHouse] = useState<HouseId>(() => bestBaseHouse(venuesForCategory('all').map((item) => item.id)));
  const [party, setParty] = useState('');
  const [copied, setCopied] = useState(false);

  const venues = venuesForCategory(category);
  if (category !== trackedCategory) {
    setTrackedCategory(category);
    const next = venuesForCategory(category);
    setSelectedId(next[0]?.id ?? selectedId);
    setHouse(bestBaseHouse(next.map((item) => item.id)));
  }

  const selected = venues.find((item) => item.id === selectedId) ?? venues[0] ?? null;
  const guests = /^\d+$/.test(party) ? Number(party) : undefined;
  const itinerary = buildShareableItinerary({
    house,
    venueIds: venues.map((item) => item.id),
    guests,
  });
  const activeCategory = VENUE_CATEGORIES.find((item) => item.id === category) ?? VENUE_CATEGORIES[0]!;

  async function copyPlan() {
    try {
      await navigator.clipboard.writeText(itinerary.shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      id="venue-matrix"
      className="uml-panel rounded-3xl p-5 sm:p-7"
      data-bot="venue-distance-matrix"
      data-themes="alpine-pine fresh-snow"
      aria-labelledby="venue-matrix-title"
    >
      <style>{MATRIX_CSS}</style>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="uml-kicker">Wedding, ski, campus, and canyon</p>
          <h2 id="venue-matrix-title" className="mt-1 font-display text-3xl">
            Utah venue drive times
          </h2>
        </div>
        <p className="max-w-sm text-xs text-[var(--uml-muted)]" data-bot="venue-disclaimer">
          {PLANNING_DISCLAIMER}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Filter venues">
        {VENUE_CATEGORIES.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={category === item.id}
            data-bot={`venue-category-${item.id}`}
            onClick={() => setCategory(item.id)}
            className={`rounded-full border px-3 py-1.5 text-xs motion-reduce:transition-none ${chipClass(category === item.id)}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <p className="mt-3 flex items-start gap-2 text-sm text-[var(--uml-muted)]">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--uml-gold)]" aria-hidden="true" />
        <span>{activeCategory.blurb}</span>
      </p>

      <div className="mt-5 overflow-x-auto rounded-2xl border border-[var(--uml-line)]">
        <table className="w-full min-w-[760px] text-left text-sm">
          <caption className="sr-only">{PLANNING_DISCLAIMER}</caption>
          <thead>
            <tr className="border-b border-[var(--uml-line)] bg-[var(--uml-surface-2)]/65">
              <th scope="col" className="px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[var(--uml-muted)]">
                Venue
              </th>
              {VENUE_HOUSES.map((column) => (
                <th key={column.id} scope="col" className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setHouse(column.id)}
                    data-bot={`venue-base-${column.id}`}
                    className={`text-left motion-reduce:transition-none ${house === column.id ? 'text-[var(--uml-gold)]' : ''}`}
                    aria-pressed={house === column.id}
                  >
                    <span className="block font-display text-xl">{column.name.replace(/^The /, '')}</span>
                    <span className="block text-[11px] font-normal text-[var(--uml-muted)]">{column.place}</span>
                  </button>
                  <a
                    href={houseExploreHref(column.id)}
                    data-bot={`venue-explore-${column.id}`}
                    className="mt-1 inline-block text-[10px] uppercase tracking-[0.14em] text-[var(--uml-gold)] hover:underline"
                  >
                    Explore this house
                    <span className="sr-only"> {column.name}</span>
                  </a>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {venues.map((item) => {
              const ranks = rankHousesForVenue(item.id);
              const selectedRow = item.id === selected?.id;
              return (
                <tr
                  key={item.id}
                  data-bot={`venue-row-${item.id}`}
                  aria-selected={selectedRow}
                  tabIndex={0}
                  onClick={() => setSelectedId(item.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setSelectedId(item.id);
                    }
                  }}
                  className={`venue-row cursor-pointer border-b border-[var(--uml-line)]/50 last:border-0 ${
                    selectedRow ? 'bg-[var(--uml-surface-2)]/70' : ''
                  }`}
                >
                  <th scope="row" className="px-4 py-3 font-normal">
                    <span className="block font-semibold">{item.name}</span>
                    <span className="mt-1 block text-[11px] text-[var(--uml-muted)]">{item.provenanceNote}</span>
                  </th>
                  {VENUE_HOUSES.map((column) => {
                    const rank = ranks.find((entry) => entry.house === column.id);
                    if (!rank) return <td key={column.id} />;
                    return (
                      <td key={column.id} className={`px-4 py-3 align-top ${rank.closest ? 'venue-closest' : ''}`}>
                        <a
                          href={rank.mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-bot={`venue-directions-${item.id}-${column.id}`}
                          onClick={(event) => event.stopPropagation()}
                          className="inline-block motion-reduce:transition-none hover:text-[var(--uml-gold)]"
                          aria-label={`${rank.timeLabel} typical planning drive from ${column.name} to ${item.name}. Opens Google Maps directions.`}
                        >
                          <span className="block text-base font-semibold">{rank.timeLabel}</span>
                          <span className="block text-[10px] uppercase tracking-[0.14em] text-[var(--uml-gold)]">
                            Google Maps
                          </span>
                        </a>
                        {rank.miles !== null && (
                          <span className="mt-1 block text-[11px] text-[var(--uml-muted)]">{rank.miles} mi</span>
                        )}
                        {rank.closest && (
                          <span className="mt-2 inline-flex rounded-full bg-[var(--uml-gold)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[var(--uml-gold-ink)]">
                            Closest
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="venue-panel mt-5 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]" data-bot="venue-detail">
          <div>
            <p className="uml-kicker">{selected.provenance === 'composed' ? 'Composed planning figure' : 'Published drive table'}</p>
            <h3 className="mt-1 font-display text-2xl">{selected.name}</h3>
            <p className="mt-2 text-sm text-[var(--uml-muted)]">{selected.summary}</p>
            <p className="mt-2 text-sm">{selected.winterNote}</p>
            <ul className="mt-4 space-y-3">
              {VENUE_HOUSES.map((column) => {
                const drive = selected.drives[column.id];
                return (
                  <li key={column.id} className="text-sm">
                    <a
                      href={drive.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[var(--uml-gold)] hover:underline"
                    >
                      <Navigation className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                      Directions from {column.name}
                    </a>
                    <span className="mt-1 block text-[var(--uml-muted)]">{drive.route}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot="venue-itinerary">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--uml-muted)]">Shuttle plan</p>
              <label className="text-xs text-[var(--uml-muted)]">
                Overnight party
                <input
                  value={party}
                  onChange={(event) => setParty(event.target.value.replace(/[^\d]/g, '').slice(0, 2))}
                  inputMode="numeric"
                  aria-label="Overnight party size"
                  data-bot="venue-party"
                  className="ml-2 w-16 rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1 text-[var(--uml-ink)]"
                />
              </label>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Shuttle base house">
              {VENUE_HOUSES.map((column) => (
                <button
                  key={column.id}
                  type="button"
                  aria-pressed={house === column.id}
                  onClick={() => setHouse(column.id)}
                  className={`rounded-full border px-3 py-1 text-xs motion-reduce:transition-none ${chipClass(house === column.id)}`}
                >
                  {column.name.replace(/^The /, '')}
                </button>
              ))}
            </div>
            <p className="mt-3 text-sm" data-bot="venue-party-note">
              {itinerary.partyNote}
            </p>
            <p className="mt-2 text-sm text-[var(--uml-muted)]">{itinerary.shuttleSummary}</p>
            <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-[var(--uml-surface-2)]/50 p-3 text-[11px] leading-relaxed text-[var(--uml-ink)]">
              {itinerary.shareText}
            </pre>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void copyPlan()}
                data-bot="venue-copy-itinerary"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] motion-reduce:transition-none"
              >
                {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy shuttle plan'}
              </button>
              <a
                href={houseHoldHref(house)}
                data-bot="venue-hold"
                className="text-xs uppercase tracking-[0.14em] text-[var(--uml-gold)] hover:underline"
              >
                {HOLD_CTA}
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
