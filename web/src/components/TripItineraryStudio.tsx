import { useEffect, useRef, useState } from 'react';
import { Copy, Lock, MapPin, Printer, Repeat, RotateCcw, Star } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  AT_THE_HOUSE,
  HOUSE_LABEL,
  ITINERARY_DAY_COUNTS,
  ITINERARY_HOUSES,
  ITINERARY_SEASONS,
  ITINERARY_VIBES,
  SEASON_LABEL,
  SLOT_KINDS,
  SLOT_LABEL,
  VIBE_LABEL,
  alternativesFor,
  buildItinerary,
  loadItinerary,
  resetItinerary,
  retargetItinerary,
  saveItinerary,
  setItineraryNote,
  swapItinerarySlot,
  toggleItineraryLock,
  toggleItineraryStar,
  type ItineraryDraft,
  type ItineraryHouse,
  type SlotKind,
} from '../lib/trip-itinerary';

const STUDIO_CSS = `
[data-bot="trip-itinerary-studio"] {
  color: var(--uml-ink);
}
html[data-theme="snow"] [data-bot="trip-itinerary-studio"] {
  background:
    linear-gradient(180deg, rgba(196, 146, 58, 0.1), transparent 160px),
    var(--uml-card);
}
:root:not([data-theme="snow"]) [data-bot="trip-itinerary-studio"] {
  background:
    linear-gradient(180deg, rgba(212, 181, 106, 0.14), transparent 160px),
    var(--uml-card);
}
[data-bot="trip-itinerary-studio"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="trip-itinerary-studio"] *,
  [data-bot="trip-itinerary-studio"] *::before,
  [data-bot="trip-itinerary-studio"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
@media print {
  [data-bot="trip-itinerary-studio"] .trip-controls {
    display: none !important;
  }
  [data-bot="trip-itinerary-studio"] {
    box-shadow: none !important;
    border: none !important;
    background: white !important;
    color: black !important;
  }
}
`;

const chipOn =
  'min-h-[44px] rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const chipIdle =
  'min-h-[44px] rounded-full border border-[var(--uml-line)] bg-transparent px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]';

function readStored(scope: ItineraryHouse): ItineraryDraft {
  if (typeof window === 'undefined') return buildItinerary({ house: scope });
  return loadItinerary(scope, window.localStorage) ?? buildItinerary({ house: scope });
}

/**
 * Day-by-day trip planner for the River House, the Ranch House, and the Lindon House.
 * Alpine Pine and Fresh Snow both read the same --uml-* tokens.
 */
export function TripItineraryStudio({ house }: { house?: HouseId | 'together' }) {
  const [scope, setScope] = useState<ItineraryHouse>(house ?? 'together');
  const [draft, setDraft] = useState<ItineraryDraft>(() => readStored(house ?? 'together'));
  const [ready, setReady] = useState(false);
  const [copyState, setCopyState] = useState<string | null>(null);
  const scheduleRef = useRef<HTMLTextAreaElement>(null);
  const prefs = useRef({ season: draft.season, vibe: draft.vibe, days: draft.days });

  useEffect(() => {
    setScope(house ?? 'together');
  }, [house]);

  useEffect(() => {
    prefs.current = { season: draft.season, vibe: draft.vibe, days: draft.days };
  }, [draft]);

  useEffect(() => {
    const saved = loadItinerary(scope, window.localStorage);
    const kept = prefs.current;
    setDraft(saved ?? buildItinerary({ house: scope, season: kept.season, vibe: kept.vibe, days: kept.days }));
    setCopyState(null);
    setReady(true);
  }, [scope]);

  useEffect(() => {
    if (!ready || draft.house !== scope) return;
    saveItinerary(draft, window.localStorage);
  }, [draft, ready, scope]);

  async function copySchedule() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('copy unavailable');
      await navigator.clipboard.writeText(draft.text);
      setCopyState('Copied. Paste the group schedule into the family chat.');
    } catch {
      const node = scheduleRef.current;
      if (node) {
        node.focus();
        node.select();
      }
      setCopyState('Copy did not run. The schedule is selected in the box. Copy it from there.');
    }
  }

  function printSchedule() {
    window.print();
  }

  return (
    <section
      data-bot="trip-itinerary-studio"
      data-house={scope}
      data-prop-house={house ?? 'unset'}
      data-season={draft.season}
      data-vibe={draft.vibe}
      data-days={draft.days}
      className="overflow-hidden rounded-[28px] border border-[var(--uml-line)] text-[var(--uml-ink)] shadow-[var(--uml-shadow)]"
      aria-labelledby="trip-itinerary-title"
    >
      <style>{STUDIO_CSS}</style>
      <div className="border-b border-[var(--uml-line)] px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">Trip itinerary</p>
        <h2 id="trip-itinerary-title" className="font-display mt-2 text-4xl leading-tight text-[var(--uml-ink)] sm:text-5xl">
          A day-by-day mountain schedule
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
          Morning, afternoon, and evening for {HOUSE_LABEL[scope]}. Swap any block, star a favorite, and
          send the plain-text schedule to the group. Planning drives are published figures.
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="trip-itinerary-house-line">
          {draft.houseLine}
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="trip-itinerary-honesty">
          {draft.honesty}
        </p>
        {draft.vibeNote ? (
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="trip-itinerary-vibe-note">
            {draft.vibeNote}
          </p>
        ) : null}
        {draft.sundayReminder ? (
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="trip-itinerary-sunday">
            {draft.sundayReminder}
          </p>
        ) : null}
      </div>

      <div className="trip-controls space-y-3 px-5 py-5 sm:px-8">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="House">
          {ITINERARY_HOUSES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={scope === id}
              data-bot={`trip-itinerary-house-${id}`}
              onClick={() => setScope(id)}
              className={scope === id ? chipOn : chipIdle}
            >
              {HOUSE_LABEL[id]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Season">
          {ITINERARY_SEASONS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={draft.season === id}
              data-bot={`trip-itinerary-season-${id}`}
              onClick={() => setDraft((current) => retargetItinerary(current, { season: id }))}
              className={draft.season === id ? chipOn : chipIdle}
            >
              {SEASON_LABEL[id]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Vibe">
          {ITINERARY_VIBES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={draft.vibe === id}
              data-bot={`trip-itinerary-vibe-${id}`}
              onClick={() => setDraft((current) => retargetItinerary(current, { vibe: id }))}
              className={draft.vibe === id ? chipOn : chipIdle}
            >
              {VIBE_LABEL[id]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Trip length">
          {ITINERARY_DAY_COUNTS.map((count) => (
            <button
              key={count}
              type="button"
              aria-pressed={draft.days === count}
              data-bot={`trip-itinerary-days-${count}`}
              onClick={() => setDraft((current) => retargetItinerary(current, { days: count }))}
              className={draft.days === count ? chipOn : chipIdle}
            >
              {count} days
            </button>
          ))}
        </div>
        <button
          type="button"
          data-bot="trip-itinerary-reset"
          onClick={() =>
            setDraft(resetItinerary({ house: scope, season: draft.season, vibe: draft.vibe, days: draft.days }))
          }
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--uml-line)] px-4 text-sm text-[var(--uml-ink)]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden />
          Reset to template
        </button>
      </div>

      <div className="space-y-6 px-5 pb-6 sm:px-8">
        {draft.daysPlan.map((day) => (
          <article
            key={day.day}
            className="rounded-[24px] border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 sm:p-5"
            data-bot={`trip-day-${day.day}`}
          >
            <h3 className="font-display text-3xl text-[var(--uml-ink)]">Day {day.day}</h3>
            <div className="mt-4 grid gap-3 lg:grid-cols-3">
              {SLOT_KINDS.map((slot) => {
                const row = day.slots[slot];
                const optionCount = alternativesFor({ house: scope, season: draft.season, slot }).length;
                return (
                  <SlotCard
                    key={slot}
                    dayNumber={day.day}
                    slot={slot}
                    row={row}
                    optionCount={optionCount}
                    onSwap={() => setDraft((current) => swapItinerarySlot(current, day.day, slot))}
                    onLock={() => setDraft((current) => toggleItineraryLock(current, day.day, slot))}
                    onStar={() => setDraft((current) => toggleItineraryStar(current, day.day, slot))}
                  />
                );
              })}
            </div>
            <label className="mt-4 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor={`trip-note-${day.day}`}>
              Group note
            </label>
            <textarea
              id={`trip-note-${day.day}`}
              data-bot={`trip-note-${day.day}`}
              value={day.note}
              maxLength={240}
              rows={2}
              placeholder="Grandma arrives 3pm"
              onChange={(event) => setDraft((current) => setItineraryNote(current, day.day, event.target.value))}
              className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-2 text-sm text-[var(--uml-ink)]"
            />
          </article>
        ))}
      </div>

      <div className="border-t border-[var(--uml-line)] px-5 py-6 sm:px-8">
        <div className="trip-controls flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-bot="trip-itinerary-copy"
            onClick={() => void copySchedule()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 text-sm font-semibold text-[var(--uml-gold-ink)]"
          >
            <Copy className="h-4 w-4" aria-hidden />
            Copy group schedule
          </button>
          <button
            type="button"
            data-bot="trip-itinerary-print"
            onClick={printSchedule}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--uml-line)] px-4 text-sm font-semibold text-[var(--uml-ink)]"
          >
            <Printer className="h-4 w-4" aria-hidden />
            Print view
          </button>
        </div>
        {copyState ? (
          <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="trip-itinerary-copy-status" aria-live="polite">
            {copyState}
          </p>
        ) : null}
        <h3 className="font-display mt-6 text-2xl text-[var(--uml-ink)]">Shareable group schedule</h3>
        <textarea
          ref={scheduleRef}
          readOnly
          data-bot="trip-itinerary-schedule"
          aria-label="Shareable group schedule"
          value={draft.text}
          rows={16}
          className="mt-3 w-full whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 text-xs leading-relaxed text-[var(--uml-ink)]"
        />
      </div>
    </section>
  );
}

function SlotCard({
  dayNumber,
  slot,
  row,
  optionCount,
  onSwap,
  onLock,
  onStar,
}: {
  dayNumber: number;
  slot: SlotKind;
  row: ItineraryDraft['daysPlan'][number]['slots'][SlotKind];
  optionCount: number;
  onSwap: () => void;
  onLock: () => void;
  onStar: () => void;
}) {
  const pacingClass =
    row.block.pacing === 'Signature'
      ? 'bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]'
      : 'border border-[var(--uml-line)] text-[var(--uml-muted)]';
  return (
    <div
      data-bot={`trip-slot-${dayNumber}-${slot}`}
      data-block={row.block.id}
      data-pacing={row.block.pacing}
      data-drive={row.badge.label}
      data-locked={row.locked ? 'yes' : 'no'}
      data-starred={row.starred ? 'yes' : 'no'}
      className="flex flex-col rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">{SLOT_LABEL[slot]}</p>
      <h4 className="font-display mt-2 text-2xl leading-tight text-[var(--uml-ink)]">{row.block.title}</h4>
      <p className="mt-2 text-sm font-semibold text-[var(--uml-ink)]" data-bot={`trip-drive-${dayNumber}-${slot}`}>
        {row.badge.label}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-[var(--uml-muted)]">{row.badge.source}</p>
      <p className="mt-3 flex-1 text-sm leading-relaxed text-[var(--uml-ink)]">{row.detail}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${pacingClass}`}>
          {row.block.pacing}
        </span>
        {row.badge.label === AT_THE_HOUSE || row.badge.label.startsWith('At the ') ? null : (
          <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--uml-muted)]">Planning drive</span>
        )}
      </div>
      {row.mapsUrl ? (
        <a
          href={row.mapsUrl}
          target="_blank"
          rel="noreferrer"
          data-bot={`trip-maps-${dayNumber}-${slot}`}
          className="mt-3 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[var(--uml-ink)] underline-offset-4 hover:underline"
        >
          <MapPin className="h-4 w-4" aria-hidden />
          Map
        </a>
      ) : null}
      {row.sundayReminder ? (
        <p className="mt-3 text-xs leading-relaxed text-[var(--uml-gold)]" data-bot={`trip-sunday-${dayNumber}-${slot}`}>
          {row.sundayReminder}
        </p>
      ) : null}
      <div className="trip-controls mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot={`trip-swap-${dayNumber}-${slot}`}
          onClick={onSwap}
          disabled={row.locked || optionCount < 2}
          aria-label={`Swap the ${SLOT_LABEL[slot]} block`}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[var(--uml-line)] px-3 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--uml-ink)] disabled:opacity-40"
        >
          <Repeat className="h-3.5 w-3.5" aria-hidden />
          Swap
        </button>
        <button
          type="button"
          data-bot={`trip-lock-${dayNumber}-${slot}`}
          onClick={onLock}
          aria-pressed={row.locked}
          aria-label={row.locked ? `Unlock the ${SLOT_LABEL[slot]} block` : `Lock the ${SLOT_LABEL[slot]} block`}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[var(--uml-line)] px-3 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--uml-ink)]"
        >
          <Lock className="h-3.5 w-3.5" aria-hidden />
          {row.locked ? 'Locked' : 'Lock'}
        </button>
        <button
          type="button"
          data-bot={`trip-star-${dayNumber}-${slot}`}
          onClick={onStar}
          aria-pressed={row.starred}
          aria-label={row.starred ? `Unstar the ${SLOT_LABEL[slot]} block` : `Star the ${SLOT_LABEL[slot]} block`}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[var(--uml-line)] px-3 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--uml-ink)]"
        >
          <Star className={`h-3.5 w-3.5 ${row.starred ? 'fill-[var(--uml-gold)] text-[var(--uml-gold)]' : ''}`} aria-hidden />
          {row.starred ? 'Starred' : 'Star'}
        </button>
      </div>
    </div>
  );
}
