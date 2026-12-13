import * as React from 'react';
import {
  FARMS_ACCESS_LABEL,
  FARMS_ACCESS_OPTIONS,
  FARMS_ANIMAL_NOTICE,
  FARMS_GUIDE_TITLE,
  FARMS_HOUSE_LABEL,
  FARMS_HOUSE_TITLE,
  FARMS_MAP_HONESTY,
  FARMS_NOTE_LIMIT,
  FARMS_NOTICE_TITLE,
  FARMS_SEASON_PROFILE,
  FARMS_SEASONS,
  FARMS_SHEET_TITLE,
  FARMS_STYLE_LABEL,
  FARMS_STYLE_OPTIONS,
  createFarmsPlan,
  farmsPackFor,
  farmsReturnFor,
  farmsSleepCap,
  farmsStopsFor,
  formatFarmsDaySheet,
  indoorLabel,
  loadFarmsPlan,
  resetFarmsPlan,
  saveFarmsPlan,
  stopById,
  stopSeasonNote,
  strollerLabel,
  type FarmsAccessFilter,
  type FarmsPlan,
  type FarmsRodeoHouseScope,
  type FarmsSeason,
  type FarmsStorage,
  type FarmsStyleFilter,
} from '../lib/utah-farms-rodeo';

export type { FarmsRodeoHouseScope };

export type UtahFarmsRodeoGuideProps = {
  house?: FarmsRodeoHouseScope;
  month?: number;
};

function readStorage(): FarmsStorage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function chipClass(active: boolean): string {
  return active
    ? 'min-h-[44px] rounded-full bg-stone-800 px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-50'
    : 'min-h-[44px] rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-600';
}

function FilterChips<T extends string>({
  legend,
  value,
  options,
  labelFor,
  bot,
  onPick,
}: {
  legend: string;
  value: T;
  options: readonly T[];
  labelFor: (id: T) => string;
  bot: string;
  onPick: (id: T) => void;
}) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">{legend}</p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={legend}>
        {options.map((id) => (
          <button
            key={id}
            type="button"
            className={chipClass(value === id)}
            data-bot={bot}
            data-value={id}
            aria-pressed={value === id}
            onClick={() => onPick(id)}
          >
            {labelFor(id)}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Multi-generation farmyard, dairy, aquarium, and summer rodeo planner for
 * Pleasant Grove, Lehi, Provo Canyon, Midway, and the Wasatch Front.
 * The root stays addressable as `utah-farms-rodeo-guide`.
 */
export function UtahFarmsRodeoGuide({ house = 'together', month }: UtahFarmsRodeoGuideProps) {
  const [plan, setPlan] = React.useState(() => loadFarmsPlan(readStorage(), house, month).plan);
  const [copyState, setCopyState] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    setPlan(loadFarmsPlan(readStorage(), house, month).plan);
  }, [house, month]);

  React.useEffect(() => {
    setCopyState('');
  }, [plan]);

  const sleepCap = farmsSleepCap(house);
  const home = farmsReturnFor(house);
  const profile = FARMS_SEASON_PROFILE[plan.season];
  const visible = farmsStopsFor(plan.style, plan.access);
  const pack = farmsPackFor(house);
  const sheet = formatFarmsDaySheet({ ...plan, house, month });

  function persist(patch: Partial<FarmsPlan>) {
    const next = createFarmsPlan({ ...plan, ...patch, house, month });
    setPlan(next);
    saveFarmsPlan(readStorage(), next);
  }

  function reset() {
    setPlan(resetFarmsPlan(readStorage(), house, month));
    setCopyState('');
  }

  async function copyPlan() {
    const text = formatFarmsDaySheet({ ...plan, house, month });
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setCopyState('Copied. Paste the family farms, animals, and rodeo day sheet into a note for the group.');
    } catch {
      const node = sheetRef.current;
      if (!node) {
        setCopyState('Select the family farms, animals, and rodeo day sheet below and copy it from there.');
        return;
      }
      node.focus();
      node.select();
      setCopyState('The family farms, animals, and rodeo day sheet is selected so you can copy it.');
    }
  }

  return (
    <section
      id="utah-farms-rodeo-guide"
      data-bot="utah-farms-rodeo-guide"
      data-house={house}
      data-season={plan.season}
      data-style={plan.style}
      data-access={plan.access}
      data-sleeps={sleepCap}
      data-guests={plan.guests}
      data-stops={visible.length}
      data-pack={pack.length}
      aria-labelledby="utah-farms-rodeo-title"
      className="overflow-hidden rounded-[28px] border border-stone-300 bg-stone-50 text-stone-900 shadow-sm"
    >
      <div className="border-b border-stone-200 bg-[linear-gradient(180deg,#f6f1e7_0%,#f5f5f4_100%)] px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-stone-500">Family farm days</p>
        <h2 id="utah-farms-rodeo-title" className="mt-2 font-serif text-4xl leading-tight text-stone-900 sm:text-5xl">
          {FARMS_GUIDE_TITLE}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-600">
          A warm multi-generation planner for family farmyards, a working dairy, animal encounters, and summer rodeo days
          around Pleasant Grove, Lehi, Provo Canyon, Midway, and the Wasatch Front.
        </p>
        <p className="mt-2 text-sm font-medium text-stone-700">{FARMS_SHEET_TITLE}</p>
        <p
          data-bot="utah-farms-rodeo-house"
          data-house={house}
          className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-stone-800 px-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-50"
        >
          {FARMS_HOUSE_LABEL[house]}
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">{FARMS_HOUSE_TITLE[house]}</p>
        <p className="mt-1 text-sm text-stone-600">Up to {sleepCap} guests on this stay.</p>
      </div>

      <div className="space-y-5 px-5 py-6 sm:px-8">
        <div role="note" data-bot="utah-farms-rodeo-notice" className="rounded-3xl border border-amber-200 bg-amber-50 px-4 py-4 text-amber-950">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em]">{FARMS_NOTICE_TITLE}</p>
          <p className="mt-2 text-sm leading-relaxed">{FARMS_ANIMAL_NOTICE}</p>
          <p className="mt-2 text-sm leading-relaxed">{FARMS_MAP_HONESTY}</p>
        </div>

        <FilterChips<FarmsSeason>
          legend="Outing season"
          value={plan.season}
          options={FARMS_SEASONS}
          labelFor={(id) => FARMS_SEASON_PROFILE[id].label}
          bot="utah-farms-rodeo-season"
          onPick={(id) => persist({ season: id })}
        />
        <p data-bot="utah-farms-rodeo-season-summary" className="max-w-3xl text-sm leading-relaxed text-stone-700">
          {profile.summary}
        </p>
        <p className="text-xs uppercase tracking-[0.14em] text-stone-500">{profile.span}</p>

        <FilterChips<FarmsStyleFilter>
          legend="Style"
          value={plan.style}
          options={FARMS_STYLE_OPTIONS}
          labelFor={(id) => FARMS_STYLE_LABEL[id]}
          bot="utah-farms-rodeo-style"
          onPick={(id) => persist({ style: id })}
        />
        <FilterChips<FarmsAccessFilter>
          legend="Stroller and indoor backup"
          value={plan.access}
          options={FARMS_ACCESS_OPTIONS}
          labelFor={(id) => FARMS_ACCESS_LABEL[id]}
          bot="utah-farms-rodeo-access"
          onPick={(id) => persist({ access: id })}
        />

        <div className="rounded-3xl border border-stone-200 bg-white/80 p-4" data-bot="utah-farms-rodeo-group">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">Group size</p>
              <p className="mt-1 text-sm text-stone-600">Held to the published stay of {sleepCap}.</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="min-h-[44px] min-w-[44px] rounded-full border border-stone-300 bg-white text-lg text-stone-800 disabled:opacity-40"
                aria-label="Fewer guests"
                disabled={plan.guests <= 1}
                onClick={() => persist({ guests: plan.guests - 1 })}
              >
                −
              </button>
              <span data-bot="utah-farms-rodeo-guests" className="min-w-10 text-center font-serif text-3xl text-stone-900">
                {plan.guests}
              </span>
              <button
                type="button"
                className="min-h-[44px] min-w-[44px] rounded-full border border-stone-300 bg-white text-lg text-stone-800 disabled:opacity-40"
                aria-label="More guests"
                disabled={plan.guests >= sleepCap}
                onClick={() => persist({ guests: plan.guests + 1 })}
              >
                +
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-3">
          {visible.map((item) => {
            const saved = plan.stopIds.includes(item.id);
            return (
              <article
                key={item.id}
                data-bot="utah-farms-rodeo-stop"
                data-stop={item.id}
                data-style={item.style}
                data-stroller={item.strollerFriendly ? 'yes' : 'no'}
                data-indoor={item.indoorBackup ? 'yes' : 'no'}
                className="rounded-3xl border border-stone-200 bg-white px-4 py-4"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-800">{FARMS_STYLE_LABEL[item.style]}</p>
                <h3 className="mt-2 font-serif text-2xl text-stone-900">{item.name}</h3>
                <p className="mt-1 text-xs uppercase tracking-[0.14em] text-stone-500">{item.area}</p>
                <p className="mt-3 text-sm leading-relaxed text-stone-700">{item.summary}</p>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">{stopSeasonNote(item, plan.season)}</p>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">{strollerLabel(item.strollerFriendly)}</p>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">{indoorLabel(item.indoorBackup)}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={chipClass(saved)}
                    data-bot="utah-farms-rodeo-save"
                    data-stop={item.id}
                    aria-pressed={saved}
                    onClick={() =>
                      persist({
                        stopIds: saved ? plan.stopIds.filter((id) => id !== item.id) : [...plan.stopIds, item.id],
                      })
                    }
                  >
                    {saved ? 'Saved' : 'Save'}
                  </button>
                  <a
                    href={item.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-bot="utah-farms-rodeo-map"
                    className="inline-flex min-h-[44px] items-center rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-700"
                  >
                    Google Maps
                  </a>
                </div>
              </article>
            );
          })}
        </div>
        {visible.length === 0 ? (
          <p data-bot="utah-farms-rodeo-empty" className="text-sm leading-relaxed text-stone-600">
            No farm stops match this filter.
          </p>
        ) : null}

        {plan.stopIds.length > 0 ? (
          <div data-bot="utah-farms-rodeo-saved" className="flex flex-wrap gap-2">
            {plan.stopIds.map((id) => {
              const item = stopById(id);
              if (!item) return null;
              return (
                <button
                  key={id}
                  type="button"
                  className={chipClass(true)}
                  data-bot="utah-farms-rodeo-unsave"
                  data-stop={id}
                  onClick={() => persist({ stopIds: plan.stopIds.filter((savedId) => savedId !== id) })}
                >
                  {item.name} · Remove
                </button>
              );
            })}
          </div>
        ) : null}

        <div data-bot="utah-farms-rodeo-pack" className="rounded-3xl border border-stone-200 bg-white px-4 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">Outing kit</p>
          <ul className="mt-3 space-y-2">
            {pack.map((item) => {
              const packed = plan.packIds.includes(item.id);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={chipClass(packed)}
                    data-bot="utah-farms-rodeo-pack-item"
                    data-pack={item.id}
                    aria-pressed={packed}
                    onClick={() =>
                      persist({
                        packIds: packed ? plan.packIds.filter((id) => id !== item.id) : [...plan.packIds, item.id],
                      })
                    }
                  >
                    {packed ? 'Packed' : 'Bring'} · {item.label}
                  </button>
                  <p className="mt-1 text-sm leading-relaxed text-stone-600">{item.detail}</p>
                </li>
              );
            })}
          </ul>
        </div>

        <article data-bot="utah-farms-rodeo-return" className="rounded-3xl border border-stone-200 bg-[#f6f1e7] px-4 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">Return home</p>
          <h3 className="mt-2 font-serif text-2xl text-stone-900">{home.title}</h3>
          <p className="mt-3 text-sm leading-relaxed text-stone-700">{home.body}</p>
          <p data-bot="utah-farms-rodeo-clocks" className="mt-2 text-sm leading-relaxed text-stone-700">
            {home.timing}
          </p>
        </article>

        <div>
          <label htmlFor="utah-farms-rodeo-note" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">
            Group note
          </label>
          <textarea
            id="utah-farms-rodeo-note"
            data-bot="utah-farms-rodeo-note"
            value={plan.note}
            maxLength={FARMS_NOTE_LIMIT}
            rows={4}
            onChange={(event) => persist({ note: event.target.value })}
            placeholder="A note for the group. It stays on this house only."
            className="mt-2 w-full resize-y rounded-3xl border border-stone-300 bg-white px-4 py-3 text-sm leading-relaxed text-stone-800"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="utah-farms-rodeo-copy"
            className="min-h-[44px] rounded-full bg-stone-800 px-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-50"
            onClick={() => void copyPlan()}
          >
            Copy Day Sheet
          </button>
          <button
            type="button"
            data-bot="utah-farms-rodeo-reset"
            className="min-h-[44px] rounded-full border border-stone-300 bg-white px-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-700"
            onClick={reset}
          >
            Reset
          </button>
        </div>
        <p aria-live="polite" className="min-h-5 text-sm text-stone-600">
          {copyState}
        </p>

        <div>
          <label htmlFor="utah-farms-rodeo-sheet" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">
            {FARMS_SHEET_TITLE}
          </label>
          <textarea
            id="utah-farms-rodeo-sheet"
            ref={sheetRef}
            readOnly
            value={sheet}
            data-bot="utah-farms-rodeo-sheet"
            className="mt-2 h-48 w-full resize-y rounded-3xl border border-stone-200 bg-white p-4 text-sm leading-relaxed text-stone-700"
          />
        </div>
      </div>
    </section>
  );
}
