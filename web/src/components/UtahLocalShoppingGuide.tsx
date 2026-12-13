import * as React from 'react';
import {
  SHOPPING_ACCESS_FILTERS,
  SHOPPING_ACCESS_LABEL,
  SHOPPING_CATEGORY_FILTERS,
  SHOPPING_CATEGORY_LABEL,
  SHOPPING_GUIDE_TITLE,
  SHOPPING_HOUSE_LABEL,
  SHOPPING_HOUSE_TITLE,
  SHOPPING_MAP_HONESTY,
  SHOPPING_NOTE_LIMIT,
  SHOPPING_NOTICE_TITLE,
  SHOPPING_SEASONS,
  SHOPPING_SEASON_PROFILE,
  SHOPPING_SHEET_TITLE,
  SHOPPING_SUNDAY_NOTICE,
  createShoppingPlan,
  districtById,
  districtCategoryLine,
  districtSeasonNote,
  districtsFor,
  formatShoppingSheet,
  loadShoppingPlan,
  normalizeShoppingHouse,
  resetShoppingPlan,
  saveShoppingPlan,
  shoppingChecklist,
  shoppingReturnFor,
  shoppingSleepCap,
  type ShoppingAccessFilter,
  type ShoppingCategoryFilter,
  type ShoppingHouseScope,
  type ShoppingPlan,
  type ShoppingSeason,
  type ShoppingStorage,
} from '../lib/utah-local-shopping';

export type { ShoppingHouseScope };

export type UtahLocalShoppingGuideProps = { house?: ShoppingHouseScope; month?: number };

const GUIDE_CSS = `
[data-bot="utah-local-shopping-guide"] button:focus-visible,
[data-bot="utah-local-shopping-guide"] a:focus-visible,
[data-bot="utah-local-shopping-guide"] textarea:focus-visible,
[data-bot="utah-local-shopping-guide"] input:focus-visible {
  outline: 2px solid #7a5b2e;
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="utah-local-shopping-guide"] *,
  [data-bot="utah-local-shopping-guide"] *::before,
  [data-bot="utah-local-shopping-guide"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

function readStorage(): ShoppingStorage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function chipClass(active: boolean): string {
  return active
    ? 'min-h-[44px] rounded-full bg-[#7a5b2e] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f4efe6]'
    : 'min-h-[44px] rounded-full border border-stone-300 bg-[#fffaf3] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-700';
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
            data-bot={`${bot}-${id}`}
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
 * Boutique, gallery, and artisan stroll planner for Utah Valley and the Wasatch Back.
 * The root stays addressable for the dashboard as `utah-local-shopping-guide`.
 */
export function UtahLocalShoppingGuide({ house = 'together', month }: UtahLocalShoppingGuideProps) {
  const scope = normalizeShoppingHouse(house);
  const [plan, setPlan] = React.useState<ShoppingPlan>(() => createShoppingPlan({ house: scope, month }));
  const [feedback, setFeedback] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    setPlan(loadShoppingPlan(readStorage(), scope, month).plan);
  }, [scope, month]);

  React.useEffect(() => {
    setFeedback('');
  }, [plan]);

  const sleepCap = shoppingSleepCap(scope);
  const home = shoppingReturnFor(scope);
  const profile = SHOPPING_SEASON_PROFILE[plan.season];
  const visible = districtsFor(plan.category, plan.access);
  const checklist = shoppingChecklist(scope);
  const sheet = formatShoppingSheet({ ...plan, house: scope, month });

  function persist(patch: Partial<ShoppingPlan>) {
    const next = createShoppingPlan({ ...plan, ...patch, house: scope, month });
    setPlan(next);
    saveShoppingPlan(readStorage(), next);
  }

  function resetHouse() {
    setPlan(resetShoppingPlan(readStorage(), scope, month));
    setFeedback('');
  }

  function toggleStop(id: string) {
    const saved = plan.stopIds.includes(id);
    persist({ stopIds: saved ? plan.stopIds.filter((savedId) => savedId !== id) : [...plan.stopIds, id] });
  }

  function togglePacked(id: string) {
    const saved = plan.packedIds.includes(id);
    persist({ packedIds: saved ? plan.packedIds.filter((savedId) => savedId !== id) : [...plan.packedIds, id] });
  }

  async function copySheet() {
    const text = formatShoppingSheet({ ...plan, house: scope, month });
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setFeedback('Copied. Paste the local shopping and gallery stroll sheet into a note for the group.');
    } catch {
      const node = sheetRef.current;
      if (!node) {
        setFeedback('Select the local shopping sheet below and copy it from there.');
        return;
      }
      node.focus();
      node.select();
      setFeedback('The local shopping sheet is selected so you can copy it.');
    }
  }

  return (
    <section
      id="utah-local-shopping-guide"
      data-bot="utah-local-shopping-guide"
      data-house={scope}
      data-season={plan.season}
      data-category={plan.category}
      data-access={plan.access}
      data-sleeps={sleepCap}
      data-guests={plan.guests}
      data-stops={visible.length}
      aria-labelledby="utah-local-shopping-title"
      className="overflow-hidden rounded-[28px] border border-stone-300 bg-[#fffaf3] text-stone-900 shadow-sm"
    >
      <style>{GUIDE_CSS}</style>
      <div className="border-b border-stone-200 bg-[linear-gradient(180deg,#f6f1e7_0%,#fffaf3_100%)] px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-stone-500">Utah Mountain days</p>
        <h2 id="utah-local-shopping-title" className="mt-2 font-serif text-4xl leading-tight text-stone-900 sm:text-5xl">
          {SHOPPING_GUIDE_TITLE}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-600">
          A relaxed stroll planner for Utah Valley and Wasatch Back boutiques, local art galleries, artisan crafts, and souvenirs.
        </p>
        <p className="mt-2 text-sm font-medium text-stone-700">{SHOPPING_SHEET_TITLE}</p>
        <p
          data-bot="utah-local-shopping-house"
          data-house={scope}
          className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-stone-800 px-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-50"
        >
          {SHOPPING_HOUSE_LABEL[scope]}
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">{SHOPPING_HOUSE_TITLE[scope]}</p>
        <p className="mt-1 text-sm text-stone-600" data-bot="utah-local-shopping-sleep-cap">
          Up to {sleepCap} guests on this stay.
        </p>
      </div>

      <div className="space-y-5 px-5 py-6 sm:px-8">
        <div role="note" data-bot="utah-local-shopping-notice" className="rounded-3xl border border-amber-200 bg-amber-50 px-4 py-4 text-amber-950">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em]">{SHOPPING_NOTICE_TITLE}</p>
          <p className="mt-2 text-sm leading-relaxed">{SHOPPING_SUNDAY_NOTICE}</p>
          <p className="mt-2 text-sm leading-relaxed">{SHOPPING_MAP_HONESTY}</p>
        </div>

        <FilterChips<ShoppingSeason>
          legend="Season"
          value={plan.season}
          options={SHOPPING_SEASONS}
          labelFor={(id) => SHOPPING_SEASON_PROFILE[id].label}
          bot="utah-local-shopping-season"
          onPick={(id) => persist({ season: id })}
        />
        <p data-bot="utah-local-shopping-season-summary" className="max-w-3xl text-sm leading-relaxed text-stone-700">
          {profile.summary}
        </p>
        <p data-bot="utah-local-shopping-walking" className="max-w-3xl text-sm leading-relaxed text-stone-700">
          {profile.walking}
        </p>
        <p className="text-xs uppercase tracking-[0.14em] text-stone-500">{profile.span}</p>

        <FilterChips<ShoppingCategoryFilter>
          legend="Category"
          value={plan.category}
          options={SHOPPING_CATEGORY_FILTERS}
          labelFor={(id) => SHOPPING_CATEGORY_LABEL[id]}
          bot="utah-local-shopping-category"
          onPick={(id) => persist({ category: id })}
        />
        <FilterChips<ShoppingAccessFilter>
          legend="Stroller and accessible walking"
          value={plan.access}
          options={SHOPPING_ACCESS_FILTERS}
          labelFor={(id) => SHOPPING_ACCESS_LABEL[id]}
          bot="utah-local-shopping-access"
          onPick={(id) => persist({ access: id })}
        />

        <div className="rounded-3xl border border-stone-200 bg-white/80 p-4" data-bot="utah-local-shopping-group">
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
                data-bot="utah-local-shopping-guests-less"
                disabled={plan.guests <= 1}
                onClick={() => persist({ guests: plan.guests - 1 })}
              >
                −
              </button>
              <span data-bot="utah-local-shopping-guests" className="min-w-10 text-center font-serif text-3xl text-stone-900">
                {plan.guests}
              </span>
              <button
                type="button"
                className="min-h-[44px] min-w-[44px] rounded-full border border-stone-300 bg-white text-lg text-stone-800 disabled:opacity-40"
                aria-label="More guests"
                data-bot="utah-local-shopping-guests-more"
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
                data-bot="utah-local-shopping-district"
                data-district={item.id}
                data-stroller={item.strollerFriendly ? 'yes' : 'no'}
                data-winter-road={item.winterRoad ? 'yes' : 'no'}
                className="rounded-3xl border border-stone-200 bg-white px-4 py-4"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-800">{item.area}</p>
                <h3 className="mt-2 font-serif text-2xl text-stone-900">{item.name}</h3>
                <p className="mt-1 text-xs uppercase tracking-[0.14em] text-stone-500">{districtCategoryLine(item)}</p>
                <p className="mt-3 text-sm leading-relaxed text-stone-700">{item.summary}</p>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">{districtSeasonNote(item, plan.season)}</p>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">{item.strollerNote}</p>
                {item.roadNote ? <p className="mt-2 text-sm leading-relaxed text-stone-800">{item.roadNote}</p> : null}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={chipClass(saved)}
                    data-bot="utah-local-shopping-save"
                    data-district={item.id}
                    aria-pressed={saved}
                    onClick={() => toggleStop(item.id)}
                  >
                    {saved ? 'Saved' : 'Save'}
                  </button>
                  <a
                    href={item.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-bot="utah-local-shopping-map"
                    data-district={item.id}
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
          <p data-bot="utah-local-shopping-empty" className="text-sm leading-relaxed text-stone-600">
            No districts match this filter. Choose another category or walking choice.
          </p>
        ) : null}

        {plan.stopIds.length > 0 ? (
          <div data-bot="utah-local-shopping-shortlist" className="flex flex-wrap gap-2">
            {plan.stopIds.map((id) => {
              const item = districtById(id);
              if (!item) return null;
              return (
                <button
                  key={id}
                  type="button"
                  className={chipClass(true)}
                  data-bot="utah-local-shopping-unsave"
                  data-district={id}
                  onClick={() => toggleStop(id)}
                >
                  {item.name} · Remove
                </button>
              );
            })}
          </div>
        ) : null}

        <section data-bot="utah-local-shopping-checklist" aria-labelledby="utah-local-shopping-checklist-title">
          <h3 id="utah-local-shopping-checklist-title" className="font-serif text-2xl text-stone-900">
            Packing and errands
          </h3>
          <ul className="mt-3 space-y-2">
            {checklist.map((item) => (
              <li key={item.id} data-bot="utah-local-shopping-checklist-item" data-item={item.id}>
                <label className="flex items-start gap-3 text-sm leading-relaxed text-stone-800">
                  <input
                    type="checkbox"
                    className="mt-1 h-5 w-5 accent-[#7a5b2e]"
                    checked={plan.packedIds.includes(item.id)}
                    data-bot="utah-local-shopping-pack"
                    data-item={item.id}
                    onChange={() => togglePacked(item.id)}
                  />
                  <span>{item.label}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>

        <article data-bot="utah-local-shopping-return" className="rounded-3xl border border-stone-200 bg-[#f6f1e7] px-4 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">Post-stroll unwind</p>
          <h3 className="mt-2 font-serif text-2xl text-stone-900">{home.title}</h3>
          <p className="mt-3 text-sm leading-relaxed text-stone-700">{home.body}</p>
          <p data-bot="utah-local-shopping-clocks" className="mt-2 text-sm leading-relaxed text-stone-700">
            {home.timing}
          </p>
        </article>

        <div>
          <label htmlFor="utah-local-shopping-note" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">
            Group note
          </label>
          <textarea
            id="utah-local-shopping-note"
            data-bot="utah-local-shopping-note"
            value={plan.note}
            maxLength={SHOPPING_NOTE_LIMIT}
            rows={4}
            onChange={(event) => persist({ note: event.target.value })}
            placeholder="A note for the group. It stays on this house only."
            className="mt-2 w-full resize-y rounded-3xl border border-stone-300 bg-white px-4 py-3 text-sm leading-relaxed text-stone-800"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="utah-local-shopping-copy"
            className="min-h-[44px] rounded-full bg-stone-800 px-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-50"
            onClick={() => void copySheet()}
          >
            Copy Local Shopping & Gallery Stroll Sheet
          </button>
          <button
            type="button"
            data-bot="utah-local-shopping-reset"
            className="min-h-[44px] rounded-full border border-stone-300 bg-white px-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-700"
            onClick={resetHouse}
          >
            Reset
          </button>
        </div>
        <p aria-live="polite" data-bot="utah-local-shopping-feedback" className="min-h-5 text-sm text-stone-600">
          {feedback}
        </p>

        <div>
          <label htmlFor="utah-local-shopping-sheet" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">
            {SHOPPING_SHEET_TITLE}
          </label>
          <textarea
            id="utah-local-shopping-sheet"
            ref={sheetRef}
            readOnly
            value={sheet}
            data-bot="utah-local-shopping-sheet"
            className="mt-2 h-48 w-full resize-y rounded-3xl border border-stone-200 bg-white p-4 text-sm leading-relaxed text-stone-700"
          />
        </div>
      </div>
    </section>
  );
}
