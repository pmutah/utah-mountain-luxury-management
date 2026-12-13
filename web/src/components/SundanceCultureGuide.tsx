import { useEffect, useMemo, useState } from 'react';
import { Copy, ExternalLink, MapPin } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  CULTURE_HONESTY,
  CULTURE_HOUSE_LABEL,
  CULTURE_HOUSES,
  CULTURE_SEASON_LABEL,
  CULTURE_SEASONS,
  CULTURE_VIBE_LABEL,
  CULTURE_VIBES,
  SUNDANCE_OFFICIAL_URL,
  buildCultureItinerary,
  cultureHighlights,
  formatCultureItinerary,
  suggestedCultureSeason,
  sundanceCultureDrive,
  sundanceDirectionsUrl,
  sundanceMinutes,
  type CultureHouse,
  type CultureSeason,
  type CultureVibe,
} from '../lib/sundance-culture';

const chipOn =
  'min-h-[44px] rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';
const chipIdle =
  'min-h-[44px] rounded-full border border-[var(--uml-line)] bg-transparent px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';

/**
 * Editorial Sundance culture guide for one house, or for all three when no house is chosen.
 * Seasons, vibes, and the copyable evening plan stay on published canyon minutes and the resort schedule.
 */
export function SundanceCultureGuide({
  house,
  initialSeason,
}: {
  house?: HouseId;
  initialSeason?: 'winter' | 'spring' | 'summer' | 'fall';
}) {
  const openingSeason = initialSeason ?? suggestedCultureSeason(new Date().getMonth());
  const [season, setSeason] = useState<CultureSeason>(openingSeason);
  const [stay, setStay] = useState<CultureHouse>(house ?? 'together');
  const [vibe, setVibe] = useState<CultureVibe>(openingSeason === 'winter' ? 'skiers' : 'art-lovers');
  const [copyState, setCopyState] = useState<string | null>(null);

  useEffect(() => {
    setStay(house ?? 'together');
  }, [house]);

  useEffect(() => {
    setCopyState(null);
  }, [season, stay, vibe]);

  const drive = useMemo(() => sundanceCultureDrive(stay), [stay]);
  const highlights = useMemo(() => cultureHighlights(season), [season]);
  const plan = useMemo(() => buildCultureItinerary({ house: stay, season, vibe }), [stay, season, vibe]);
  const planText = useMemo(() => formatCultureItinerary(plan), [plan]);
  const inPlan = new Set(plan.beats.flatMap((beat) => (beat.highlightId ? [beat.highlightId] : [])));
  const evening = plan.beats.filter((beat) => beat.part === 'evening');
  const weekend = plan.beats.filter((beat) => beat.part === 'weekend');

  async function copyPlan() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('copy unavailable');
      await navigator.clipboard.writeText(planText);
      setCopyState('Copied. Paste the evening plan into a note for the group.');
    } catch {
      setCopyState('Copy did not run. Select the evening plan below and copy it from there.');
    }
  }

  return (
    <section
      id="sundance-culture-guide"
      data-bot="sundance-culture-guide"
      data-season={season}
      data-house={stay}
      data-vibe={vibe}
      data-sundance-minutes={stay === 'together' ? sundanceMinutes(drive.closest) : sundanceMinutes(stay)}
      className="overflow-hidden rounded-[28px] border border-[var(--uml-line)] bg-[var(--uml-card)] text-[var(--uml-ink)] shadow-[var(--uml-shadow)]"
      aria-labelledby="sundance-culture-title"
    >
      <div className="border-b border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">Sundance mountain culture</p>
        <h2 id="sundance-culture-title" className="font-display mt-2 text-4xl leading-tight text-[var(--uml-ink)] sm:text-5xl">
          Arts, theatre, film, and the canyon
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
          Seasonal days at Sundance Mountain Resort from the River House, the Ranch House, and the Lindon House.
          Pick a season and a group, then copy one evening plan.
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="sundance-culture-honesty">
          {CULTURE_HONESTY}
        </p>
      </div>

      <div className="px-5 py-6 sm:px-8">
        <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="Season">
          {CULTURE_SEASONS.map((id) => {
            const active = season === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                data-bot="sundance-culture-season"
                data-season={id}
                className={active ? chipOn : chipIdle}
                onClick={() => setSeason(id)}
              >
                {CULTURE_SEASON_LABEL[id]}
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {highlights.map((item) => {
            const selected = inPlan.has(item.id);
            return (
              <article
                key={item.id}
                data-bot="sundance-culture-highlight"
                data-highlight={item.id}
                data-in-plan={selected ? 'yes' : 'no'}
                className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4"
              >
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">
                  {item.part === 'evening' ? 'Evening' : 'Weekend'}
                  {selected ? ' · In this plan' : ''}
                </p>
                <h3 className="font-display mt-2 text-2xl text-[var(--uml-ink)]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{item.detail}</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  {item.links.map((link) => (
                    <a
                      key={link.href + link.label}
                      href={link.href}
                      target="_blank"
                      rel="noreferrer"
                      data-bot="sundance-culture-link"
                      className="inline-flex items-center gap-1 text-sm text-[var(--uml-gold)] underline decoration-[var(--uml-line)] underline-offset-4"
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

        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="House">
          {CULTURE_HOUSES.map((id) => {
            const active = stay === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                data-bot="sundance-culture-house"
                data-house={id}
                className={active ? chipOn : chipIdle}
                onClick={() => setStay(id)}
              >
                {CULTURE_HOUSE_LABEL[id]}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Group vibe">
          {CULTURE_VIBES.map((id) => {
            const active = vibe === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                data-bot="sundance-culture-vibe"
                data-vibe={id}
                className={active ? chipOn : chipIdle}
                onClick={() => setVibe(id)}
              >
                {CULTURE_VIBE_LABEL[id]}
              </button>
            );
          })}
        </div>

        <div className="mt-6 rounded-2xl border border-[var(--uml-line)] p-4" data-bot="sundance-culture-drive">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">
            <MapPin aria-hidden="true" className="size-3.5" />
            Drive to Sundance
          </p>
          <div className="mt-3 flex flex-wrap gap-6">
            {drive.rows.map((row) => (
              <p key={row.house} data-bot="sundance-culture-minutes" data-house={row.house} data-minutes={row.minutes}>
                <span className="font-display block text-4xl leading-none text-[var(--uml-ink)]">{row.minutes}</span>
                <span className="mt-1 block text-sm text-[var(--uml-muted)]">min from {row.label}</span>
              </p>
            ))}
          </div>
          <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="sundance-culture-closest">
            {CULTURE_HOUSE_LABEL[drive.closest]} is the closest of the three, at {sundanceMinutes(drive.closest)} minutes.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{drive.corridor}</p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="sundance-culture-pin">
            {drive.note}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            {stay === 'together'
              ? drive.rows.map((row) => (
                  <a
                    key={row.house}
                    href={sundanceDirectionsUrl(row.house)}
                    target="_blank"
                    rel="noreferrer"
                    data-bot="sundance-culture-directions"
                    data-house={row.house}
                    className="text-sm text-[var(--uml-gold)] underline decoration-[var(--uml-line)] underline-offset-4"
                  >
                    Directions from {row.label}
                  </a>
                ))
              : (
                  <a
                    href={sundanceDirectionsUrl(stay)}
                    target="_blank"
                    rel="noreferrer"
                    data-bot="sundance-culture-directions"
                    data-house={stay}
                    className="text-sm text-[var(--uml-gold)] underline decoration-[var(--uml-line)] underline-offset-4"
                  >
                    Directions from {CULTURE_HOUSE_LABEL[stay]}
                  </a>
                )}
            <a
              href={SUNDANCE_OFFICIAL_URL}
              target="_blank"
              rel="noreferrer"
              data-bot="sundance-culture-schedule"
              className="text-sm text-[var(--uml-gold)] underline decoration-[var(--uml-line)] underline-offset-4"
            >
              Official Sundance Resort schedule
            </a>
          </div>
        </div>

        <div className="mt-6" data-bot="sundance-culture-beats">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">This plan</p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="sundance-culture-approach">
            {plan.approach}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="sundance-culture-setting">
            {plan.settingLine}
          </p>
          <h3 className="font-display mt-5 text-3xl text-[var(--uml-ink)]">Evening</h3>
          {evening.map((beat) => (
            <article key={`evening-${beat.title}`} className="mt-3" data-bot="sundance-culture-beat" data-part="evening">
              <h4 className="text-base text-[var(--uml-ink)]">{beat.title}</h4>
              <p className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">{beat.detail}</p>
            </article>
          ))}
          <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]">{plan.returnLine}</p>
          <h3 className="font-display mt-5 text-3xl text-[var(--uml-ink)]">Weekend</h3>
          {weekend.map((beat) => (
            <article key={`weekend-${beat.title}`} className="mt-3" data-bot="sundance-culture-beat" data-part="weekend">
              <h4 className="text-base text-[var(--uml-ink)]">{beat.title}</h4>
              <p className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">{beat.detail}</p>
            </article>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button type="button" data-bot="sundance-culture-copy" className={chipOn} onClick={() => void copyPlan()}>
            <span className="inline-flex items-center gap-2">
              <Copy aria-hidden="true" className="size-3.5" />
              Copy evening plan
            </span>
          </button>
          {copyState ? (
            <p className="text-sm text-[var(--uml-muted)]" data-bot="sundance-culture-copy-status" role="status">
              {copyState}
            </p>
          ) : null}
        </div>
        <pre
          data-bot="sundance-culture-plan"
          className="mt-4 whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 font-sans text-sm leading-relaxed text-[var(--uml-ink)]"
        >
          {planText}
        </pre>
      </div>
    </section>
  );
}
