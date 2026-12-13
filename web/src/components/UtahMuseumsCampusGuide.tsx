import * as React from 'react';
import {
  MUSEUM_CATEGORY_LABEL,
  MUSEUM_CATEGORY_OPTIONS,
  MUSEUM_GUIDE_TITLE,
  MUSEUM_HOUSE_LABEL,
  MUSEUM_HOUSE_TITLE,
  MUSEUM_LARGE_GROUP,
  MUSEUM_LARGE_GROUP_NOTE,
  MUSEUM_MAP_HONESTY,
  MUSEUM_NOTE_LIMIT,
  MUSEUM_NOTICE_TITLE,
  MUSEUM_PACE_LABEL,
  MUSEUM_PACES,
  MUSEUM_SEASON_PROFILE,
  MUSEUM_SEASONS,
  MUSEUM_SETTING_LABEL,
  MUSEUM_SETTINGS,
  MUSEUM_SHEET_TITLE,
  MUSEUM_STROLLER_FILTERS,
  MUSEUM_STROLLER_LABEL,
  MUSEUM_SUNDAY_NOTICE,
  createMuseumPlan,
  formatCulturalDaySheet,
  largeGroupReminder,
  loadMuseumPlan,
  museumReturnFor,
  museumSleepCap,
  museumsFor,
  paceLabel,
  resetMuseumPlan,
  saveMuseumPlan,
  strollerLabel,
  venueBadge,
  venueById,
  venueSeasonNote,
  venueSettingLabel,
  type MuseumCategoryFilter,
  type MuseumPaceFilter,
  type MuseumPlan,
  type MuseumSeason,
  type MuseumsHouseScope,
  type MuseumSettingFilter,
  type MuseumStorage,
  type MuseumStrollerFilter,
} from '../lib/utah-museums-campus';

export type { MuseumsHouseScope };

export type UtahMuseumsCampusGuideProps = {
  house?: MuseumsHouseScope;
  month?: number;
};

function readStorage(): MuseumStorage | null {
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
 * Daytime cultural guide for Utah Valley and the Wasatch Back.
 * The root stays addressable for the dashboard as `utah-museums-campus-guide`.
 */
export function UtahMuseumsCampusGuide({ house = 'together', month }: UtahMuseumsCampusGuideProps) {
  const [plan, setPlan] = React.useState(() => loadMuseumPlan(readStorage(), house, month).plan);
  const [copyState, setCopyState] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    setPlan(loadMuseumPlan(readStorage(), house, month).plan);
  }, [house, month]);

  React.useEffect(() => {
    setCopyState('');
  }, [plan]);

  const sleepCap = museumSleepCap(house);
  const home = museumReturnFor(house);
  const profile = MUSEUM_SEASON_PROFILE[plan.season];
  const visible = museumsFor(plan.category, plan.setting, plan.pace, plan.stroller);
  const sheet = formatCulturalDaySheet({ ...plan, house });
  const groupAlert = largeGroupReminder(plan.guests);

  function persist(patch: Partial<MuseumPlan>) {
    const next = createMuseumPlan({ ...plan, ...patch, house, month });
    setPlan(next);
    saveMuseumPlan(readStorage(), next);
  }

  function reset() {
    setPlan(resetMuseumPlan(readStorage(), house, month));
    setCopyState('');
  }

  async function copyPlan() {
    const text = formatCulturalDaySheet({ ...plan, house });
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setCopyState('Copied. Paste the cultural day sheet into a note for the group.');
    } catch {
      const node = sheetRef.current;
      if (!node) {
        setCopyState('Select the cultural day sheet below and copy it from there.');
        return;
      }
      node.focus();
      node.select();
      setCopyState('The cultural day sheet is selected so you can copy it.');
    }
  }

  return (
    <section
      id="utah-museums-campus-guide"
      data-bot="utah-museums-campus-guide"
      data-house={house}
      data-season={plan.season}
      data-category={plan.category}
      data-setting={plan.setting}
      data-pace={plan.pace}
      data-stroller={plan.stroller}
      data-sleeps={sleepCap}
      data-guests={plan.guests}
      data-venues={visible.length}
      data-large-group={plan.guests >= MUSEUM_LARGE_GROUP ? 'yes' : 'no'}
      aria-labelledby="utah-museums-campus-title"
      className="overflow-hidden rounded-[28px] border border-stone-300 bg-stone-50 text-stone-900 shadow-sm"
    >
      <div className="border-b border-stone-200 bg-[linear-gradient(180deg,#f6f1e7_0%,#f5f5f4_100%)] px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-stone-500">Utah Mountain days</p>
        <h2 id="utah-museums-campus-title" className="mt-2 font-serif text-4xl leading-tight text-stone-900 sm:text-5xl">
          {MUSEUM_GUIDE_TITLE}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-600">
          A daytime cultural, science, art, garden, and heritage itinerary around Lindon, Provo, Lehi, Heber Valley, and Park City.
          Built for multi-generation groups, families, BYU campus visitors, and warm or stormy afternoons.
        </p>
        <p className="mt-2 text-sm font-medium text-stone-700">{MUSEUM_SHEET_TITLE}</p>
        <p
          data-bot="utah-museums-campus-house"
          data-house={house}
          className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-stone-800 px-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-50"
        >
          {MUSEUM_HOUSE_LABEL[house]}
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">{MUSEUM_HOUSE_TITLE[house]}</p>
        <p className="mt-1 text-sm text-stone-600">Up to {sleepCap} guests on this stay.</p>
      </div>

      <div className="space-y-5 px-5 py-6 sm:px-8">
        <div role="note" data-bot="utah-museums-campus-notice" className="rounded-3xl border border-amber-200 bg-amber-50 px-4 py-4 text-amber-950">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em]">{MUSEUM_NOTICE_TITLE}</p>
          <p className="mt-2 text-sm leading-relaxed">{MUSEUM_SUNDAY_NOTICE}</p>
          <p className="mt-2 text-sm leading-relaxed">{MUSEUM_MAP_HONESTY}</p>
        </div>

        <FilterChips<MuseumSeason>
          legend="Season"
          value={plan.season}
          options={MUSEUM_SEASONS}
          labelFor={(id) => MUSEUM_SEASON_PROFILE[id].label}
          bot="utah-museums-campus-season"
          onPick={(id) => persist({ season: id })}
        />
        <p data-bot="utah-museums-campus-season-summary" className="max-w-3xl text-sm leading-relaxed text-stone-700">
          {profile.summary}
        </p>
        <p className="text-xs uppercase tracking-[0.14em] text-stone-500">{profile.span}</p>

        <FilterChips<MuseumCategoryFilter>
          legend="Category"
          value={plan.category}
          options={MUSEUM_CATEGORY_OPTIONS}
          labelFor={(id) => MUSEUM_CATEGORY_LABEL[id]}
          bot="utah-museums-campus-category"
          onPick={(id) => persist({ category: id })}
        />
        <FilterChips<MuseumSettingFilter>
          legend="Setting"
          value={plan.setting}
          options={MUSEUM_SETTINGS}
          labelFor={(id) => MUSEUM_SETTING_LABEL[id]}
          bot="utah-museums-campus-setting"
          onPick={(id) => persist({ setting: id })}
        />
        <FilterChips<MuseumPaceFilter>
          legend="Pacing"
          value={plan.pace}
          options={MUSEUM_PACES}
          labelFor={(id) => MUSEUM_PACE_LABEL[id]}
          bot="utah-museums-campus-pace"
          onPick={(id) => persist({ pace: id })}
        />
        <FilterChips<MuseumStrollerFilter>
          legend="Stroller and step-free"
          value={plan.stroller}
          options={MUSEUM_STROLLER_FILTERS}
          labelFor={(id) => MUSEUM_STROLLER_LABEL[id]}
          bot="utah-museums-campus-stroller"
          onPick={(id) => persist({ stroller: id })}
        />

        <div className="rounded-3xl border border-stone-200 bg-white/80 p-4" data-bot="utah-museums-campus-group">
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
              <span data-bot="utah-museums-campus-guests" className="min-w-10 text-center font-serif text-3xl text-stone-900">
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
          <p data-bot="utah-museums-campus-large-group" className="mt-3 text-sm leading-relaxed text-stone-700">
            {MUSEUM_LARGE_GROUP_NOTE}
          </p>
          {groupAlert ? <p className="mt-2 text-sm font-medium leading-relaxed text-stone-800">{groupAlert}</p> : null}
        </div>

        <div className="grid gap-3">
          {visible.map((item) => {
            const saved = plan.venueIds.includes(item.id);
            return (
              <article
                key={item.id}
                data-bot="utah-museums-campus-venue"
                data-venue={item.id}
                data-category={item.category}
                data-setting={item.setting}
                data-pace={item.pace}
                data-stroller={item.strollerFriendly ? 'yes' : 'no'}
                className="rounded-3xl border border-stone-200 bg-white px-4 py-4"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-800">{venueBadge(item, plan.season)}</p>
                <h3 className="mt-2 font-serif text-2xl text-stone-900">{item.name}</h3>
                <p className="mt-1 text-xs uppercase tracking-[0.14em] text-stone-500">
                  {item.area} · {MUSEUM_CATEGORY_LABEL[item.category]} · {venueSettingLabel(item.setting)} · {paceLabel(item.pace)}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-stone-700">{item.summary}</p>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">{venueSeasonNote(item, plan.season)}</p>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">{strollerLabel(item.strollerFriendly)}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={chipClass(saved)}
                    data-bot="utah-museums-campus-save"
                    data-venue={item.id}
                    aria-pressed={saved}
                    onClick={() =>
                      persist({ venueIds: saved ? plan.venueIds.filter((id) => id !== item.id) : [...plan.venueIds, item.id] })
                    }
                  >
                    {saved ? 'Saved' : 'Save'}
                  </button>
                  <a
                    href={item.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-bot="utah-museums-campus-map"
                    className="inline-flex min-h-[44px] items-center rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-700"
                  >
                    Google Maps
                  </a>
                </div>
              </article>
            );
          })}
        </div>

        {plan.venueIds.length > 0 ? (
          <div data-bot="utah-museums-campus-saved" className="flex flex-wrap gap-2">
            {plan.venueIds.map((id) => {
              const item = venueById(id);
              if (!item) return null;
              return (
                <button
                  key={id}
                  type="button"
                  className={chipClass(true)}
                  data-bot="utah-museums-campus-unsave"
                  data-venue={id}
                  onClick={() => persist({ venueIds: plan.venueIds.filter((savedId) => savedId !== id) })}
                >
                  {item.name} · Remove
                </button>
              );
            })}
          </div>
        ) : null}

        <article data-bot="utah-museums-campus-return" className="rounded-3xl border border-stone-200 bg-[#f6f1e7] px-4 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">Afternoon return</p>
          <h3 className="mt-2 font-serif text-2xl text-stone-900">{home.title}</h3>
          <p className="mt-3 text-sm leading-relaxed text-stone-700">{home.body}</p>
          <p data-bot="utah-museums-campus-clocks" className="mt-2 text-sm leading-relaxed text-stone-700">
            {home.timing}
          </p>
        </article>

        <div>
          <label htmlFor="utah-museums-campus-note" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">
            Group note
          </label>
          <textarea
            id="utah-museums-campus-note"
            data-bot="utah-museums-campus-note"
            value={plan.note}
            maxLength={MUSEUM_NOTE_LIMIT}
            rows={4}
            onChange={(event) => persist({ note: event.target.value })}
            placeholder="A note for the group. It stays on this house only."
            className="mt-2 w-full resize-y rounded-3xl border border-stone-300 bg-white px-4 py-3 text-sm leading-relaxed text-stone-800"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="utah-museums-campus-copy"
            className="min-h-[44px] rounded-full bg-stone-800 px-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-50"
            onClick={() => void copyPlan()}
          >
            Copy Cultural Day Sheet
          </button>
          <button
            type="button"
            data-bot="utah-museums-campus-reset"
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
          <label htmlFor="utah-museums-campus-sheet" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">
            Cultural Day Sheet
          </label>
          <textarea
            id="utah-museums-campus-sheet"
            ref={sheetRef}
            readOnly
            value={sheet}
            data-bot="utah-museums-campus-sheet"
            className="mt-2 h-48 w-full resize-y rounded-3xl border border-stone-200 bg-white p-4 text-sm leading-relaxed text-stone-700"
          />
        </div>
      </div>
    </section>
  );
}
