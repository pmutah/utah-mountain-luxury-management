import { useEffect, useMemo, useState } from 'react';
import { Copy, ExternalLink, MapPin } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  ALL_SPANS_LINE,
  BRIEF_TITLE,
  EXCURSION_BASECAMPS,
  EXCURSION_BASECAMP_LABEL,
  EXCURSION_HONESTY,
  EXCURSION_HOUSE_LABEL,
  EXCURSION_SEASONS,
  EXCURSION_SEASON_LABEL,
  EXCURSION_SPAN_DETAIL,
  EXCURSION_SPAN_FILTERS,
  NO_PRICE_NOTE,
  SPAN_FILTER_LABEL,
  basecampHouses,
  cautionActive,
  closestPublishedHouse,
  defaultExcursionSeason,
  excursionCorridorNotes,
  excursionDirectionsUrl,
  excursionDriveLines,
  excursionsFor,
  formatUtahExcursionBrief,
  googleMapsSearchUrl,
  seasonalCautionExcursions,
  type ExcursionBasecamp,
  type ExcursionSeason,
  type ExcursionSpanFilter,
} from '../lib/utah-excursions';

const chipOn =
  'min-h-[44px] rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';
const chipIdle =
  'min-h-[44px] rounded-full border border-[var(--uml-line)] bg-transparent px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';

/**
 * Editorial excursion planner for half days, full days, and Mighty 5 road pairs.
 * Winter and spring surface seasonal cautions for Timpanogos Cave and Mirror Lake.
 */
export function UtahExcursionsGuide({
  house,
  initialSeason,
}: {
  house?: HouseId;
  initialSeason?: 'winter' | 'spring' | 'summer' | 'fall';
}) {
  const [season, setSeason] = useState<ExcursionSeason>(initialSeason ?? defaultExcursionSeason());
  const [span, setSpan] = useState<ExcursionSpanFilter>('all');
  const [basecamp, setBasecamp] = useState<ExcursionBasecamp>(house ?? 'together');
  const [copyState, setCopyState] = useState<string | null>(null);

  useEffect(() => {
    setBasecamp(house ?? 'together');
    setCopyState(null);
  }, [house]);

  useEffect(() => {
    if (!initialSeason) return;
    setSeason(initialSeason);
    setCopyState(null);
  }, [initialSeason]);

  useEffect(() => {
    setCopyState(null);
  }, [season, span, basecamp]);

  const rows = useMemo(() => excursionsFor(span), [span]);
  const cautions = useMemo(() => seasonalCautionExcursions(season), [season]);
  const brief = useMemo(
    () => formatUtahExcursionBrief({ house: basecamp, season, span }),
    [basecamp, season, span],
  );
  const houses = basecampHouses(basecamp);

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('copy unavailable');
      await navigator.clipboard.writeText(brief);
      setCopyState('Copied. Paste the Utah Excursion Day-Trip Brief into a note for the group.');
    } catch {
      setCopyState('Copy did not run. Select the brief below and copy it from there.');
    }
  }

  return (
    <section
      id="utah-excursions-guide"
      data-bot="utah-excursions-guide"
      data-house={house ?? 'unset'}
      data-basecamp={basecamp}
      data-season={season}
      data-span={span}
      data-seasonal-caution={cautions.length > 0 ? 'on' : 'off'}
      className="overflow-hidden rounded-[28px] border border-[var(--uml-line)] bg-[var(--uml-card)] text-[var(--uml-ink)] shadow-[var(--uml-shadow)]"
      aria-labelledby="utah-excursions-title"
    >
      <div className="border-b border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">
          Utah day trips
        </p>
        <h2
          id="utah-excursions-title"
          className="font-display mt-2 text-4xl leading-tight text-[var(--uml-ink)] sm:text-5xl"
        >
          Excursions from a Provo Canyon basecamp
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
          Half days, full days, and multi-day Mighty 5 pairings from the River House, the Ranch House,
          and the Lindon House. Published canyon-map minutes stay on the drive table. Everything else is
          an approximate planning estimate.
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="utah-excursions-honesty">
          {EXCURSION_HONESTY}
        </p>
        <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="utah-excursions-prices">
          {NO_PRICE_NOTE}
        </p>
      </div>

      <div className="space-y-6 px-5 py-6 sm:px-8">
        <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="Season">
          {EXCURSION_SEASONS.map((id) => {
            const active = season === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                data-bot="utah-excursions-season"
                data-season={id}
                className={active ? chipOn : chipIdle}
                onClick={() => setSeason(id)}
              >
                {EXCURSION_SEASON_LABEL[id]}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Trip span">
          {EXCURSION_SPAN_FILTERS.map((id) => {
            const active = span === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                data-bot="utah-excursions-span"
                data-span={id}
                className={active ? chipOn : chipIdle}
                onClick={() => setSpan(id)}
              >
                {SPAN_FILTER_LABEL[id]}
              </button>
            );
          })}
        </div>
        <p className="text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="utah-excursions-span-detail">
          {span === 'all' ? ALL_SPANS_LINE : EXCURSION_SPAN_DETAIL[span]}
        </p>

        <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Basecamp">
          {EXCURSION_BASECAMPS.map((id) => {
            const active = basecamp === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                data-bot="utah-excursions-house"
                data-house={id}
                className={active ? chipOn : chipIdle}
                onClick={() => setBasecamp(id)}
              >
                {EXCURSION_BASECAMP_LABEL[id]}
              </button>
            );
          })}
        </div>

        <div
          data-bot="utah-excursions-season-caution"
          data-active={cautions.length > 0 ? 'on' : 'off'}
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-4"
        >
          {cautions.length > 0 ? (
            <>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">
                Seasonal caution for {EXCURSION_SEASON_LABEL[season]}
              </p>
              <ul className="mt-3 space-y-3">
                {cautions.map((row) => (
                  <li key={row.id} data-bot="utah-excursions-caution" data-excursion={row.id}>
                    <p className="font-display text-xl text-[var(--uml-ink)]">{row.name}</p>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">{row.seasonNote}</p>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm leading-relaxed text-[var(--uml-muted)]">
              Winter and spring surface seasonal cautions for Timpanogos Cave and the Mirror Lake Scenic
              Byway. Standing season notes stay on those cards.
            </p>
          )}
        </div>

        <div className="space-y-4">
          {rows.map((row) => {
            const caution = cautionActive(row, season);
            const closest = closestPublishedHouse(row);
            const corridor = excursionCorridorNotes(row);
            return (
              <article
                key={row.id}
                data-bot="utah-excursions-card"
                data-excursion={row.id}
                data-span={row.span}
                data-caution={caution ? 'on' : 'off'}
                className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 sm:p-5"
              >
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">
                  {SPAN_FILTER_LABEL[row.span]}
                  {caution ? ' · Seasonal caution' : ''}
                </p>
                <h3 className="font-display mt-2 text-2xl text-[var(--uml-ink)] sm:text-3xl">{row.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{row.spanReason}</p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{row.summary}</p>
                <p
                  className={`mt-3 text-sm leading-relaxed ${caution ? 'text-[var(--uml-gold)]' : 'text-[var(--uml-muted)]'}`}
                  data-bot="utah-excursions-season-note"
                >
                  {row.seasonNote}
                </p>
                {houses.map((id) => {
                  const lines = excursionDriveLines(row, id);
                  if (lines.length === 0) return null;
                  return (
                    <div key={id} className="mt-3" data-bot="utah-excursions-drive" data-house={id}>
                      {lines.map((line) => (
                        <p key={line} className="text-sm leading-relaxed text-[var(--uml-ink)]">
                          {line}
                        </p>
                      ))}
                    </div>
                  );
                })}
                {corridor.map((note) => (
                  <p key={note} className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">
                    {note}
                  </p>
                ))}
                {row.approximateNote ? (
                  <p
                    className="mt-3 border-l-2 border-[var(--uml-gold)] pl-3 text-sm leading-relaxed text-[var(--uml-muted)]"
                    data-bot="utah-excursions-estimate"
                  >
                    {row.approximateNote}
                  </p>
                ) : null}
                {closest ? (
                  <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="utah-excursions-closest">
                    Closest published drive: {EXCURSION_HOUSE_LABEL[closest.house]}, {closest.minutes}{' '}
                    published planning minutes.
                  </p>
                ) : null}
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
                  {row.maps.map((map) => (
                    <a
                      key={map.query}
                      href={googleMapsSearchUrl(map.query)}
                      target="_blank"
                      rel="noreferrer"
                      data-bot="utah-excursions-maps"
                      data-excursion={row.id}
                      className="inline-flex min-h-[44px] items-center gap-1 text-sm text-[var(--uml-gold)] underline decoration-[var(--uml-line)] underline-offset-4"
                    >
                      <MapPin aria-hidden="true" className="size-3.5" />
                      Google Maps search · {map.label}
                      <ExternalLink aria-hidden="true" className="size-3.5" />
                    </a>
                  ))}
                  {houses.map((id) => (
                    <a
                      key={id}
                      href={excursionDirectionsUrl(row, id)}
                      target="_blank"
                      rel="noreferrer"
                      data-bot="utah-excursions-directions"
                      data-excursion={row.id}
                      data-house={id}
                      className="inline-flex min-h-[44px] items-center gap-1 text-sm text-[var(--uml-gold)] underline decoration-[var(--uml-line)] underline-offset-4"
                    >
                      Directions from {EXCURSION_HOUSE_LABEL[id]}
                      <ExternalLink aria-hidden="true" className="size-3.5" />
                    </a>
                  ))}
                  {row.links.map((link) => (
                    <a
                      key={link.href}
                      href={link.href}
                      target="_blank"
                      rel="noreferrer"
                      data-bot="utah-excursions-link"
                      className="inline-flex min-h-[44px] items-center gap-1 text-sm text-[var(--uml-muted)] underline decoration-[var(--uml-line)] underline-offset-4 hover:text-[var(--uml-ink)]"
                    >
                      {link.label}
                      <ExternalLink aria-hidden="true" className="size-3.5" />
                    </a>
                  ))}
                </div>
              </article>
            );
          })}
        </div>

        <div className="border-t border-[var(--uml-line)] pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-2xl text-[var(--uml-ink)]">{BRIEF_TITLE}</h3>
            <button
              type="button"
              data-bot="utah-excursions-copy"
              className={chipOn}
              onClick={() => void copyBrief()}
            >
              <span className="inline-flex items-center gap-2">
                <Copy aria-hidden="true" className="size-3.5" />
                Copy brief
              </span>
            </button>
          </div>
          {copyState ? (
            <p className="mt-3 text-sm text-[var(--uml-gold)]" aria-live="polite" data-bot="utah-excursions-copy-state">
              {copyState}
            </p>
          ) : null}
          <pre
            data-bot="utah-excursions-brief"
            className="mt-4 max-h-96 overflow-auto whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 font-sans text-xs leading-relaxed text-[var(--uml-muted)]"
          >
            {brief}
          </pre>
        </div>
      </div>
    </section>
  );
}
