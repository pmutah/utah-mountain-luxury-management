import { useEffect, useMemo, useState } from 'react';
import { Copy, ExternalLink, MapPin } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  DINING_CATEGORIES,
  DINING_CATEGORY_LABEL,
  DINING_HOUSE_LABEL,
  DINING_VIBE_LABEL,
  DINING_VIBES,
  HOURS_DISCLAIMER,
  buildDiningPlan,
  closestHouse,
  diningDirectionsUrl,
  filterDiningSpots,
  googleMapsSearchUrl,
  type DiningCategory,
  type DiningSpot,
  type DiningVibe,
} from '../lib/canyon-dining';

function chipClass(active: boolean): string {
  return active
    ? 'rounded-full bg-[var(--uml-gold)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--uml-gold-ink)]'
    : 'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]';
}

/**
 * Editorial dining guide for one house, or for all three when no house is chosen.
 * Drive badges are planning figures. The copy block is a wish list for Nora.
 */
export function CanyonDiningGuide({ house }: { house?: HouseId }) {
  const [category, setCategory] = useState<DiningCategory | 'all'>('all');
  const [vibe, setVibe] = useState<DiningVibe | 'all'>('all');
  const [picked, setPicked] = useState<string[]>([]);
  const [copyState, setCopyState] = useState<string | null>(null);

  useEffect(() => {
    setPicked([]);
    setCopyState(null);
  }, [house, category, vibe]);

  const spots = useMemo(
    () => filterDiningSpots({ house, category, vibe }),
    [house, category, vibe],
  );
  const plan = useMemo(
    () =>
      buildDiningPlan({
        house,
        category,
        vibe,
        selectedIds: picked.length > 0 ? picked : undefined,
      }),
    [house, category, vibe, picked],
  );

  function toggle(id: string) {
    setCopyState(null);
    setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function copyPlan() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('copy unavailable');
      await navigator.clipboard.writeText(plan.text);
      setCopyState('Copied. Paste it into the group text or a note for Nora.');
    } catch {
      setCopyState('Copy did not run. Select the plan below and copy it from there.');
    }
  }

  const sortLine = house
    ? `Sorted by the planning drive from ${DINING_HOUSE_LABEL[house].name}.`
    : 'Sorted by whichever house is closest.';

  return (
    <section
      data-bot="canyon-dining-guide"
      data-house={house ?? 'all'}
      className="rounded-[28px] border border-[var(--uml-line)] bg-[var(--uml-card)] p-5 text-[var(--uml-ink)] shadow-[var(--uml-shadow)] sm:p-7"
      aria-labelledby="canyon-dining-title"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">
        Provo Canyon dining
      </p>
      <h2 id="canyon-dining-title" className="mt-2 text-2xl text-[var(--uml-ink)]">
        Sundance, the Heber Valley, and a table in town
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
        A directory for the River House, the Ranch House, and the Lindon House. Check the tables the group
        actually wants, then copy one plan.
      </p>
      {plan.setting ? (
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="canyon-dining-setting">
          {plan.setting}
        </p>
      ) : null}
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="canyon-dining-disclaimer">
        {HOURS_DISCLAIMER}
      </p>
      <p className="mt-2 text-xs text-[var(--uml-muted)]" data-bot="canyon-dining-sort">
        {sortLine} Each card badges the closest house. Minutes are planning figures, not live traffic.
      </p>

      <div className="mt-5 flex flex-wrap gap-1.5" role="group" aria-label="Dining categories">
        <button
          type="button"
          aria-pressed={category === 'all'}
          data-bot="canyon-dining-category-all"
          onClick={() => setCategory('all')}
          className={chipClass(category === 'all')}
        >
          All
        </button>
        {DINING_CATEGORIES.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={category === id}
            data-bot={`canyon-dining-category-${id}`}
            onClick={() => setCategory(id)}
            className={chipClass(category === id)}
          >
            {DINING_CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Dining vibes">
        <button
          type="button"
          aria-pressed={vibe === 'all'}
          data-bot="canyon-dining-vibe-all"
          onClick={() => setVibe('all')}
          className={chipClass(vibe === 'all')}
        >
          Any vibe
        </button>
        {DINING_VIBES.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={vibe === id}
            data-bot={`canyon-dining-vibe-${id}`}
            onClick={() => setVibe(id)}
            className={chipClass(vibe === id)}
          >
            {DINING_VIBE_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-3">
        {spots.map((spot) => (
          <DiningCard
            key={spot.id}
            spot={spot}
            house={house}
            picked={picked.includes(spot.id)}
            onToggle={toggle}
          />
        ))}
        {spots.length === 0 ? (
          <p className="text-sm text-[var(--uml-muted)]" data-bot="canyon-dining-empty">
            Nothing in this filter. Clear a chip and try again.
          </p>
        ) : null}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          data-bot="canyon-dining-copy"
          onClick={() => void copyPlan()}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)]"
        >
          <Copy className="h-4 w-4" aria-hidden />
          Copy dining plan for group
        </button>
        <span className="text-xs text-[var(--uml-muted)]">
          {picked.length > 0
            ? `${picked.length} checked for the group plan.`
            : 'Nothing checked, so the copy includes every spot in this filter.'}
        </span>
      </div>
      {copyState ? (
        <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="canyon-dining-copy-status" aria-live="polite">
          {copyState}
        </p>
      ) : null}

      <pre
        data-bot="canyon-dining-plan"
        className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 text-xs leading-relaxed text-[var(--uml-ink)]"
      >
        {plan.text}
      </pre>
    </section>
  );
}

function DiningCard({
  spot,
  house,
  picked,
  onToggle,
}: {
  spot: DiningSpot;
  house?: HouseId;
  picked: boolean;
  onToggle: (id: string) => void;
}) {
  const closest = closestHouse(spot);
  const closestMinutes = spot.minutes[closest];
  const fromHere = house ? spot.minutes[house] : null;
  const vibeLine = DINING_VIBES.filter((id) => spot.vibes.includes(id))
    .map((id) => DINING_VIBE_LABEL[id])
    .join(' · ');

  return (
    <article
      data-bot="canyon-dining-spot"
      data-spot={spot.id}
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--uml-gold)]">
            {DINING_CATEGORY_LABEL[spot.category]}
          </p>
          <h3 className="mt-1 text-lg text-[var(--uml-ink)]">{spot.name}</h3>
          <p className="mt-1 text-xs text-[var(--uml-muted)]">
            {spot.area} · {spot.address}
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-[var(--uml-ink)]">
          <input
            type="checkbox"
            checked={picked}
            onChange={() => onToggle(spot.id)}
            data-bot={`canyon-dining-pick-${spot.id}`}
            className="accent-[var(--uml-gold)]"
          />
          On the group plan
        </label>
      </div>

      <p
        data-bot="canyon-dining-closest"
        className="mt-3 inline-flex items-start gap-2 rounded-full border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-1.5 text-xs text-[var(--uml-ink)]"
      >
        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--uml-gold)]" aria-hidden />
        <span>
          {fromHere !== null && house && house !== closest
            ? `${fromHere} min from ${DINING_HOUSE_LABEL[house].short} · `
            : ''}
          Closest house: {DINING_HOUSE_LABEL[closest].name} · {closestMinutes} min planning drive
        </span>
      </p>
      <p className="mt-2 text-[11px] leading-relaxed text-[var(--uml-muted)]">{spot.driveAnchor}</p>
      <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{spot.note}</p>
      <p className="mt-2 text-xs leading-relaxed text-[var(--uml-muted)]">{vibeLine}</p>
      <p className="mt-2 text-xs leading-relaxed text-[var(--uml-gold)]" data-bot="canyon-dining-sunday">
        {spot.sundayNote}
      </p>
      <p className="mt-2 text-xs leading-relaxed text-[var(--uml-muted)]" data-bot="canyon-dining-wish">
        {spot.noraWish}
      </p>

      <div className="mt-3 flex flex-wrap gap-4 text-xs">
        <a
          href={googleMapsSearchUrl(spot.mapsQuery)}
          target="_blank"
          rel="noreferrer"
          data-bot="canyon-dining-maps"
          data-spot={spot.id}
          className="inline-flex items-center gap-1 text-[var(--uml-gold)] underline"
        >
          Google Maps search
          <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
        {house ? (
          <a
            href={diningDirectionsUrl(house, spot)}
            target="_blank"
            rel="noreferrer"
            data-bot="canyon-dining-directions"
            data-spot={spot.id}
            className="inline-flex items-center gap-1 text-[var(--uml-gold)] underline"
          >
            Directions from {DINING_HOUSE_LABEL[house].short}
            <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        ) : null}
        {spot.website ? (
          <a
            href={spot.website}
            target="_blank"
            rel="noreferrer"
            data-bot="canyon-dining-site"
            data-spot={spot.id}
            className="inline-flex items-center gap-1 text-[var(--uml-gold)] underline"
          >
            Official site
            <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        ) : null}
      </div>
    </article>
  );
}
