import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw, Shield } from 'lucide-react';
import {
  BEGINNER_TOGGLE_HINT,
  CHALK_BELAY_NOTE,
  DISCIPLINE_DETAIL,
  DISCIPLINE_LABEL,
  SEASON_COPY,
  VERTICAL_COPY_LABEL,
  VERTICAL_DECK,
  VERTICAL_DISCIPLINES,
  VERTICAL_GUIDE_HEADING,
  VERTICAL_GUIDE_KICKER,
  VERTICAL_HOUSE_LABEL,
  VERTICAL_NOTE_LIMIT,
  VERTICAL_PACK_NOTE,
  VERTICAL_RESET_LABEL,
  VERTICAL_SAFETY_NOTICE,
  VERTICAL_SEASONS,
  buildVerticalReadinessPlan,
  defaultVerticalState,
  formatVerticalAdventureSheet,
  houseVerticalIntro,
  houseVerticalStaging,
  isNearVerticalSpot,
  loadVerticalPlan,
  orderedVerticalSpots,
  prepareVerticalState,
  resetVerticalPlan,
  resolveVerticalHouse,
  saveVerticalPlan,
  toggleVerticalSpot,
  verticalStorageKey,
  type VerticalAdventureState,
  type VerticalDiscipline,
  type VerticalHouseScope,
  type VerticalSeason,
  type VerticalStorage,
} from '../lib/utah-vertical-adventures';

export type UtahVerticalAdventuresGuideProps = { house?: VerticalHouseScope; month?: number };

function browserStorage(): VerticalStorage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function pillClass(active: boolean): string {
  return active
    ? 'min-h-11 rounded-full bg-stone-800 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-50'
    : 'min-h-11 rounded-full border border-stone-300 bg-white/80 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-600';
}

/**
 * Safety-first vertical day planner for a guest stay.
 * The first paint follows the month. Saved plans load after that, one house at a time.
 */
export function UtahVerticalAdventuresGuide({ house = 'together', month }: UtahVerticalAdventuresGuideProps) {
  const scope = resolveVerticalHouse(house);
  const titleId = React.useId();
  const noteId = React.useId();
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const [stored, setStored] = React.useState<VerticalAdventureState>(() => defaultVerticalState(scope, month));
  const [status, setStatus] = React.useState('');
  const state = stored.house === scope ? stored : defaultVerticalState(scope, month);

  React.useEffect(() => {
    const loaded = loadVerticalPlan(browserStorage(), scope, month);
    setStored(loaded.state);
    setStatus('');
  }, [scope, month]);

  const plan = buildVerticalReadinessPlan(state.house, state.participants, state.season, state.includeBeginners);
  const spots = orderedVerticalSpots(state.house, state.discipline, state.includeBeginners);
  const sheet = formatVerticalAdventureSheet(state);
  const nearCount = spots.filter((spot) => isNearVerticalSpot(scope, spot.id)).length;

  function commit(next: VerticalAdventureState) {
    const clean = prepareVerticalState({ ...next, house: scope }, month);
    setStored(clean);
    saveVerticalPlan(browserStorage(), clean);
    setStatus('');
  }

  function chooseSeason(season: VerticalSeason) {
    commit({ ...state, season });
  }

  function chooseDiscipline(discipline: VerticalDiscipline) {
    commit({ ...state, discipline });
  }

  function resetPlan() {
    setStored(resetVerticalPlan(browserStorage(), scope, month));
    setStatus('Vertical plan reset for this house.');
  }

  function copySheet() {
    const text = formatVerticalAdventureSheet(state);
    const node = sheetRef.current;
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) {
      node?.focus();
      node?.select();
      setStatus('Clipboard unavailable. The adventure sheet is selected in the box.');
      return;
    }
    void clipboard.writeText(text).then(
      () => setStatus('Adventure sheet copied.'),
      () => {
        node?.focus();
        node?.select();
        setStatus('Clipboard unavailable. The adventure sheet is selected in the box.');
      },
    );
  }

  return (
    <section
      data-bot="utah-vertical-adventures-guide"
      data-house={scope}
      data-season={state.season}
      data-discipline={state.discipline}
      data-participants={state.participants}
      data-beginners={state.includeBeginners ? 'yes' : 'no'}
      data-month={month ?? ''}
      data-storage-key={verticalStorageKey(scope)}
      data-max={plan.maxParticipants}
      data-shoes={plan.shoes}
      data-bottles={plan.waterBottles}
      data-layers={plan.layers}
      data-vehicles={plan.vehicles}
      aria-labelledby={titleId}
      className="mx-auto w-full max-w-3xl rounded-3xl border border-stone-300 bg-[#f6f1e7] text-stone-800 shadow-md"
    >
      <div className="border-b border-stone-200 px-5 py-6 sm:px-8 sm:py-8">
        <p
          data-bot="utah-vertical-house-badge"
          className="inline-flex items-center rounded-full border border-stone-300 bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600"
        >
          {VERTICAL_HOUSE_LABEL[scope]}
        </p>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-widest text-stone-500">{VERTICAL_GUIDE_KICKER}</p>
        <h2 id={titleId} className="font-display mt-2 text-4xl leading-tight text-stone-900 sm:text-5xl">
          {VERTICAL_GUIDE_HEADING}
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">{VERTICAL_DECK}</p>
        <p data-bot="utah-vertical-intro" className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">
          {houseVerticalIntro(scope)}
        </p>
        <div
          data-bot="utah-vertical-safety-notice"
          role="note"
          className="mt-6 rounded-2xl bg-stone-800 px-4 py-4 text-stone-50"
        >
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-stone-300">
            <Shield className="h-3.5 w-3.5" aria-hidden />
            Guided-safety, weight, age, and weather
          </p>
          <p className="mt-2 text-sm leading-relaxed">{VERTICAL_SAFETY_NOTICE}</p>
        </div>
      </div>

      <div className="grid gap-8 px-5 py-6 sm:px-8">
        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Season</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Season" data-bot="utah-vertical-season">
            {VERTICAL_SEASONS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.season === id}
                data-bot={`utah-vertical-season-${id}`}
                className={pillClass(state.season === id)}
                onClick={() => chooseSeason(id)}
              >
                {SEASON_COPY[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-vertical-season-detail" className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">
            {plan.seasonCue}
          </p>
        </fieldset>

        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Discipline</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Discipline" data-bot="utah-vertical-discipline">
            {VERTICAL_DISCIPLINES.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.discipline === id}
                data-bot={`utah-vertical-discipline-${id}`}
                className={pillClass(state.discipline === id)}
                onClick={() => chooseDiscipline(id)}
              >
                {DISCIPLINE_LABEL[id]}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm leading-relaxed text-stone-600">{DISCIPLINE_DETAIL[state.discipline]}</p>
        </fieldset>

        <div data-bot="utah-vertical-participants" data-participants={state.participants} data-max={plan.maxParticipants}>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Participants</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              aria-label="Fewer participants"
              disabled={state.participants <= 1}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-800 disabled:opacity-40"
              onClick={() => commit({ ...state, participants: state.participants - 1 })}
            >
              <Minus className="h-4 w-4" aria-hidden />
            </button>
            <p className="min-w-28 text-center">
              <span className="font-display text-4xl text-stone-900">{state.participants}</span>
              <span className="mt-1 block text-xs uppercase tracking-widest text-stone-500">participants</span>
            </p>
            <button
              type="button"
              aria-label="More participants"
              disabled={state.participants >= plan.maxParticipants}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-800 disabled:opacity-40"
              onClick={() => commit({ ...state, participants: state.participants + 1 })}
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              aria-pressed={state.includeBeginners}
              data-bot="utah-vertical-beginners"
              className={pillClass(state.includeBeginners)}
              onClick={() => commit({ ...state, includeBeginners: !state.includeBeginners })}
            >
              Beginners in the group
            </button>
          </div>
          <p className="mt-2 text-sm text-stone-600">Up to {plan.maxParticipants} participants for this stay.</p>
          <p data-bot="utah-vertical-beginner-hint" className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-700">
            {BEGINNER_TOGGLE_HINT}
          </p>
          {plan.includeBeginners ? (
            <p
              data-bot="utah-vertical-beginner-priority"
              className="mt-4 rounded-2xl bg-stone-800 px-4 py-3 text-sm leading-relaxed text-stone-50"
            >
              {plan.beginnerGuidance}
            </p>
          ) : null}
          <dl
            data-bot="utah-vertical-readiness"
            data-shoes={plan.shoes}
            data-bottles={plan.waterBottles}
            data-layers={plan.layers}
            data-vehicles={plan.vehicles}
            className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            <ReadinessStat label="Closed-toe shoes" value={plan.shoes} />
            <ReadinessStat label="Water bottles" value={plan.waterBottles} />
            <ReadinessStat label="Sun and wind layers" value={plan.layers} />
            <ReadinessStat label="Carpool vehicles" value={plan.vehicles} />
          </dl>
          <p data-bot="utah-vertical-pack-note" className="mt-3 text-sm leading-relaxed text-stone-700">
            {VERTICAL_PACK_NOTE}
          </p>
          <p data-bot="utah-vertical-chalk" className="mt-2 text-sm leading-relaxed text-stone-700">
            {CHALK_BELAY_NOTE}
          </p>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-display text-2xl text-stone-900">Corridors</h3>
            <p className="text-xs uppercase tracking-widest text-stone-500">
              {state.spotIds.length} saved
              {nearCount > 0 ? ` · ${nearCount} close` : ''}
            </p>
          </div>
          <div className="mt-4 grid gap-3">
            {spots.length === 0 ? <p className="text-sm text-stone-600">No corridors match this discipline.</p> : null}
            {spots.map((spot) => {
              const saved = state.spotIds.includes(spot.id);
              const near = isNearVerticalSpot(scope, spot.id);
              return (
                <article
                  key={spot.id}
                  data-bot={`utah-vertical-spot-${spot.id}`}
                  data-saved={saved ? 'yes' : 'no'}
                  data-discipline={spot.discipline}
                  className="rounded-2xl border border-stone-200 bg-white/80 p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">{spot.area}</p>
                      <h4 className="font-display mt-1 text-2xl text-stone-900">{spot.name}</h4>
                    </div>
                    <p className="rounded-full bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600">
                      {near ? 'Close to this stay' : spot.tag}
                    </p>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-stone-700">{spot.cue}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={saved}
                      data-bot={`utah-vertical-save-${spot.id}`}
                      aria-label={saved ? `Remove ${spot.name} from the adventure sheet` : `Save ${spot.name} for the adventure sheet`}
                      className={pillClass(saved)}
                      onClick={() => commit(toggleVerticalSpot(state, spot.id))}
                    >
                      {saved ? 'Saved' : 'Save'}
                    </button>
                    <a
                      href={spot.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-bot={`utah-vertical-map-${spot.id}`}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-700"
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden />
                      Google Maps search
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <article data-bot="utah-vertical-staging" className="rounded-2xl border border-stone-200 bg-stone-100/80 p-4">
          <h3 className="font-display text-2xl text-stone-900">Gear staging and recovery</h3>
          <p className="mt-2 text-sm leading-relaxed text-stone-700">{houseVerticalStaging(scope)}</p>
        </article>

        <label htmlFor={noteId} className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Group note</span>
          <textarea
            id={noteId}
            data-bot="utah-vertical-note"
            value={state.note}
            maxLength={VERTICAL_NOTE_LIMIT}
            rows={4}
            placeholder="Plans for the group. This note stays on this device."
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-800"
            onChange={(event) => commit({ ...state, note: event.target.value })}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="utah-vertical-copy"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-stone-800 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-50"
            onClick={copySheet}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden />
            {VERTICAL_COPY_LABEL}
          </button>
          <button
            type="button"
            data-bot="utah-vertical-reset"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-700"
            onClick={resetPlan}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {VERTICAL_RESET_LABEL}
          </button>
        </div>
        <p aria-live="polite" className="min-h-5 text-sm text-stone-600">
          {status}
        </p>

        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Adventure sheet</span>
          <textarea
            ref={sheetRef}
            readOnly
            value={sheet}
            rows={12}
            data-bot="utah-vertical-sheet"
            aria-label="Adventure sheet"
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-700"
          />
        </label>
      </div>
    </section>
  );
}

function ReadinessStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-stone-100 px-3 py-2">
      <dt className="text-[10px] uppercase tracking-widest text-stone-500">{label}</dt>
      <dd className="mt-1 text-lg text-stone-900">{value}</dd>
    </div>
  );
}
