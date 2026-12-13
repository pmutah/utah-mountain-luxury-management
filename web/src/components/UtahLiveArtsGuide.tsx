import * as React from 'react';
import {
  ARTS_HOUSE_LABEL,
  ARTS_HOUSE_TITLE,
  ARTS_NOTE_LIMIT,
  ARTS_NOTICE_TITLE,
  ARTS_SCHEDULE_NOTICE,
  ARTS_SEASON_PROFILE,
  ARTS_SEASONS,
  ARTS_SETTING_LABEL,
  ARTS_SETTINGS,
  ARTS_SHEET_TITLE,
  artsReturnFor,
  buildArtsEveningKit,
  createArtsPlan,
  formatArtsEveningSheet,
  loadArtsPlan,
  resetArtsPlan,
  saveArtsPlan,
  venueBadge,
  venueSeasonNote,
  venueSettingLabel,
  venuesFor,
  type ArtsHouseScope,
  type ArtsPlan,
  type ArtsStorage,
} from '../lib/utah-live-arts';

export type UtahLiveArtsGuideProps = {
  house?: ArtsHouseScope;
  month?: number;
};

function readStorage(): ArtsStorage | null {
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

/**
 * Evening arts guide for Provo Canyon and Utah Valley.
 * The root stays addressable for the dashboard as `utah-live-arts-guide`.
 */
export function UtahLiveArtsGuide({ house = 'together', month }: UtahLiveArtsGuideProps) {
  const [plan, setPlan] = React.useState(() => loadArtsPlan(readStorage(), house, month).plan);
  const [copyState, setCopyState] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    setPlan(loadArtsPlan(readStorage(), house, month).plan);
  }, [house, month]);

  React.useEffect(() => {
    setCopyState('');
  }, [plan]);

  const kit = buildArtsEveningKit(house, plan.guests, plan.setting);
  const home = artsReturnFor(house);
  const profile = ARTS_SEASON_PROFILE[plan.season];
  const visible = venuesFor(plan.setting);
  const sheet = formatArtsEveningSheet({ ...plan, house });
  const kitCards = [
    ['Low-back lawn chairs', kit.lawnChairs],
    ['Picnic blankets', kit.blankets],
    ['Warm dusk jackets', kit.jackets],
    ['Carpool vehicles', kit.vehicles],
  ] as const;

  function persist(patch: Partial<ArtsPlan>) {
    const next = createArtsPlan({ ...plan, ...patch, house });
    setPlan(next);
    saveArtsPlan(readStorage(), next);
  }

  function reset() {
    setPlan(resetArtsPlan(readStorage(), house, month));
    setCopyState('');
  }

  async function copyPlan() {
    const text = formatArtsEveningSheet({ ...plan, house });
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setCopyState('Copied. Paste the evening plan into a note for the group.');
    } catch {
      const node = sheetRef.current;
      if (!node) {
        setCopyState('Select the evening plan below and copy it from there.');
        return;
      }
      node.focus();
      node.select();
      setCopyState('The evening plan is selected so you can copy it.');
    }
  }

  return (
    <section
      id="utah-live-arts-guide"
      data-bot="utah-live-arts-guide"
      data-house={house}
      data-season={plan.season}
      data-setting={plan.setting}
      data-sleeps={kit.sleepCap}
      data-guests={kit.guests}
      aria-labelledby="utah-live-arts-title"
      className="overflow-hidden rounded-[28px] border border-stone-300 bg-stone-50 text-stone-900 shadow-sm"
    >
      <div className="border-b border-stone-200 bg-[linear-gradient(180deg,#f6f1e7_0%,#f5f5f4_100%)] px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-stone-500">Utah Mountain evenings</p>
        <h2 id="utah-live-arts-title" className="mt-2 font-serif text-4xl leading-tight text-stone-900 sm:text-5xl">
          {ARTS_SHEET_TITLE}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-600">
          A guide to live music, theater, and amphitheater evenings around Provo Canyon and Utah Valley.
        </p>
        <p
          data-bot="utah-live-arts-house"
          data-house={house}
          className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-stone-800 px-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-50"
        >
          {ARTS_HOUSE_LABEL[house]}
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">{ARTS_HOUSE_TITLE[house]}</p>
        <p className="mt-1 text-sm text-stone-600">Up to {kit.sleepCap} guests on this stay.</p>
      </div>

      <div className="space-y-5 px-5 py-6 sm:px-8">
        <div role="note" data-bot="utah-live-arts-notice" className="rounded-3xl border border-amber-200 bg-amber-50 px-4 py-4 text-amber-950">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em]">{ARTS_NOTICE_TITLE}</p>
          <p className="mt-2 text-sm leading-relaxed">{ARTS_SCHEDULE_NOTICE}</p>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">Season</p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Season">
            {ARTS_SEASONS.map((id) => (
              <button
                key={id}
                type="button"
                className={chipClass(plan.season === id)}
                data-bot="utah-live-arts-season"
                data-season={id}
                aria-pressed={plan.season === id}
                onClick={() => persist({ season: id })}
              >
                {ARTS_SEASON_PROFILE[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-live-arts-season-summary" className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">
            {profile.summary}
          </p>
          <p className="mt-1 text-xs uppercase tracking-[0.14em] text-stone-500">{profile.span}</p>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">Setting</p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Setting">
            {ARTS_SETTINGS.map((id) => (
              <button
                key={id}
                type="button"
                className={chipClass(plan.setting === id)}
                data-bot="utah-live-arts-setting"
                data-setting={id}
                aria-pressed={plan.setting === id}
                onClick={() => persist({ setting: id })}
              >
                {ARTS_SETTING_LABEL[id]}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-stone-200 bg-white/80 p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">Group size</p>
              <p className="mt-1 text-sm text-stone-600">Held to the published stay of {kit.sleepCap}.</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="min-h-[44px] min-w-[44px] rounded-full border border-stone-300 bg-white text-lg text-stone-800 disabled:opacity-40"
                aria-label="Fewer guests"
                disabled={kit.guests <= 1}
                onClick={() => persist({ guests: kit.guests - 1 })}
              >
                −
              </button>
              <span data-bot="utah-live-arts-guests" className="min-w-10 text-center font-serif text-3xl text-stone-900">
                {kit.guests}
              </span>
              <button
                type="button"
                className="min-h-[44px] min-w-[44px] rounded-full border border-stone-300 bg-white text-lg text-stone-800 disabled:opacity-40"
                aria-label="More guests"
                disabled={kit.guests >= kit.sleepCap}
                onClick={() => persist({ guests: kit.guests + 1 })}
              >
                +
              </button>
            </div>
          </div>
        </div>

        <div data-bot="utah-live-arts-kit" className="grid gap-3 sm:grid-cols-2">
          {kitCards.map(([label, count]) => (
            <article key={label} className="rounded-3xl border border-stone-200 bg-white px-4 py-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">{label}</p>
              <p className="mt-2 font-serif text-3xl text-stone-900">{count}</p>
            </article>
          ))}
        </div>
        <p className="max-w-3xl text-sm leading-relaxed text-stone-700">{kit.packingCue}</p>
        <p className="max-w-3xl text-sm leading-relaxed text-stone-700">{kit.quietReturn}</p>

        <div className="grid gap-3">
          {visible.map((item) => {
            const saved = plan.venueIds.includes(item.id);
            return (
              <article
                key={item.id}
                data-bot="utah-live-arts-venue"
                data-venue={item.id}
                data-setting={item.setting}
                className="rounded-3xl border border-stone-200 bg-white px-4 py-4"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-800">{venueBadge(item, plan.season)}</p>
                <h3 className="mt-2 font-serif text-2xl text-stone-900">{item.name}</h3>
                <p className="mt-1 text-xs uppercase tracking-[0.14em] text-stone-500">
                  {item.area} · {venueSettingLabel(item.setting)}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-stone-700">{item.corridor}</p>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">{venueSeasonNote(item, plan.season)}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={chipClass(saved)}
                    data-bot="utah-live-arts-save"
                    data-venue={item.id}
                    aria-pressed={saved}
                    onClick={() => persist({ venueIds: saved ? plan.venueIds.filter((id) => id !== item.id) : [...plan.venueIds, item.id] })}
                  >
                    {saved ? 'Saved' : 'Save'}
                  </button>
                  <a
                    href={item.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-bot="utah-live-arts-map"
                    className="inline-flex min-h-[44px] items-center rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-700"
                  >
                    Google Maps
                  </a>
                </div>
              </article>
            );
          })}
        </div>

        <article data-bot="utah-live-arts-return" className="rounded-3xl border border-stone-200 bg-[#f6f1e7] px-4 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">Evening return</p>
          <h3 className="mt-2 font-serif text-2xl text-stone-900">{home.title}</h3>
          <p className="mt-3 text-sm leading-relaxed text-stone-700">{home.body}</p>
          <p className="mt-2 text-sm leading-relaxed text-stone-700">{home.timing}</p>
        </article>

        <div>
          <label htmlFor="utah-live-arts-note" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">
            Group note
          </label>
          <textarea
            id="utah-live-arts-note"
            data-bot="utah-live-arts-note"
            value={plan.note}
            maxLength={ARTS_NOTE_LIMIT}
            rows={4}
            onChange={(event) => persist({ note: event.target.value })}
            placeholder="A note for the group. It stays on this house only."
            className="mt-2 w-full resize-y rounded-3xl border border-stone-300 bg-white px-4 py-3 text-sm leading-relaxed text-stone-800"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="utah-live-arts-copy"
            className="min-h-[44px] rounded-full bg-stone-800 px-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-50"
            onClick={() => void copyPlan()}
          >
            Copy Evening Plan
          </button>
          <button
            type="button"
            data-bot="utah-live-arts-reset"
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
          <label htmlFor="utah-live-arts-sheet" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">
            Evening plan
          </label>
          <textarea
            id="utah-live-arts-sheet"
            ref={sheetRef}
            readOnly
            value={sheet}
            data-bot="utah-live-arts-sheet"
            className="mt-2 h-48 w-full resize-y rounded-3xl border border-stone-200 bg-white p-4 text-sm leading-relaxed text-stone-700"
          />
        </div>
      </div>
    </section>
  );
}
