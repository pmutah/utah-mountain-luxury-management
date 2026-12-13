import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw, Shield } from 'lucide-react';
import {
  PICNIC_ALL_VIBES_DETAIL,
  PICNIC_ALL_VIBES_LABEL,
  PICNIC_COPY_LABEL,
  PICNIC_GUIDE_HEADING,
  PICNIC_GUIDE_KICKER,
  PICNIC_GUIDE_LEDE,
  PICNIC_HOUSE_LABEL,
  PICNIC_LNT_NOTICE,
  PICNIC_NOTE_LIMIT,
  PICNIC_RESET_LABEL,
  PICNIC_SEASON_GUIDE,
  PICNIC_SEASONS,
  PICNIC_VIBE_GUIDE,
  PICNIC_VIBES,
  defaultPicnicPlan,
  formatPicnicOverlookSheet,
  loadPicnicPlan,
  picnicChecks,
  picnicHousePrep,
  picnicSleepCap,
  picnicStayClockLine,
  picnicStorageKey,
  picnicSupplies,
  picnicSupplyLine,
  preparePicnicPlan,
  resetPicnicPlan,
  resolvePicnicHouse,
  savePicnicPlan,
  togglePicnicCheck,
  togglePicnicSpot,
  visiblePicnicSpots,
  type PicnicHouseScope,
  type PicnicPlan,
  type PicnicSeason,
  type PicnicVibeFilter,
} from '../lib/utah-picnic-overlooks';

export type { PicnicHouseScope };
export type UtahPicnicOverlooksGuideProps = { house?: PicnicHouseScope; month?: number };

/**
 * Canyon-meadow card. The guide sets its own paper so a dark page cannot wash
 * the type out. Motion stays off when the guest asks for less.
 */
const GUIDE_CSS = `
[data-bot="utah-picnic-overlooks-guide"] {
  color: #292524;
  background:
    radial-gradient(80% 42% at 100% 0%, rgba(194, 98, 42, 0.16), transparent 48%),
    linear-gradient(180deg, #fbf6ef 0%, #f3e6d4 100%);
  border: 1px solid #e7d7c3;
  box-shadow: 0 18px 40px rgba(63, 46, 34, 0.08);
}
[data-bot="utah-picnic-overlooks-guide"] .picnic-well,
[data-bot="utah-picnic-overlooks-guide"] textarea {
  background: rgba(255, 252, 247, 0.9);
  border: 1px solid #e7d7c3;
  color: #292524;
}
[data-bot="utah-picnic-overlooks-guide"] .picnic-notice {
  background: #3f2e22;
  color: #f8f1e7;
}
[data-bot="utah-picnic-overlooks-guide"] .picnic-choice {
  min-height: 44px;
  background: transparent;
  color: #44403c;
  border: 1px solid #ddcbb6;
}
[data-bot="utah-picnic-overlooks-guide"] .picnic-choice.is-on {
  background: #3f2e22;
  color: #f8f1e7;
  border-color: #3f2e22;
}
[data-bot="utah-picnic-overlooks-guide"] button:focus-visible,
[data-bot="utah-picnic-overlooks-guide"] a:focus-visible,
[data-bot="utah-picnic-overlooks-guide"] textarea:focus-visible,
[data-bot="utah-picnic-overlooks-guide"] input:focus-visible {
  outline: 2px solid #9a3412;
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="utah-picnic-overlooks-guide"] :is(a, button, textarea, input) {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="utah-picnic-overlooks-guide"] *,
  [data-bot="utah-picnic-overlooks-guide"] *::before,
  [data-bot="utah-picnic-overlooks-guide"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipOn = 'picnic-choice is-on rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]';
const chipIdle = 'picnic-choice rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]';

function browserStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function UtahPicnicOverlooksGuide({ house = 'together', month }: UtahPicnicOverlooksGuideProps) {
  const scope = resolvePicnicHouse(house);
  const titleId = React.useId();
  const noteId = React.useId();
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const [plan, setPlan] = React.useState<PicnicPlan>(() => defaultPicnicPlan(scope, month));
  const [status, setStatus] = React.useState('');
  const active = plan.house === scope ? plan : defaultPicnicPlan(scope, month);

  React.useEffect(() => {
    const loaded = loadPicnicPlan(browserStorage(), scope, month);
    setPlan(loaded.plan);
    setStatus('');
  }, [scope, month]);

  const cap = picnicSleepCap(scope);
  const season = PICNIC_SEASON_GUIDE[active.season];
  const vibeLabel = active.vibe === 'all' ? PICNIC_ALL_VIBES_LABEL : PICNIC_VIBE_GUIDE[active.vibe].label;
  const vibeDetail = active.vibe === 'all' ? PICNIC_ALL_VIBES_DETAIL : PICNIC_VIBE_GUIDE[active.vibe].detail;
  const checks = picnicChecks(scope, active.groupSize);
  const supplies = picnicSupplies(active.groupSize);
  const spots = visiblePicnicSpots(active.vibe, active.stepFree);
  const sheet = formatPicnicOverlookSheet(active);
  const clock = picnicStayClockLine(scope);

  function commit(next: PicnicPlan) {
    const clean = preparePicnicPlan({ ...next, house: scope }, month);
    setPlan(clean);
    savePicnicPlan(browserStorage(), clean, month);
    setStatus('');
  }

  function chooseSeason(next: PicnicSeason) {
    commit({ ...active, season: next });
  }

  function chooseVibe(next: PicnicVibeFilter) {
    commit({ ...active, vibe: next });
  }

  function resetPlan() {
    setPlan(resetPicnicPlan(browserStorage(), scope, month));
    setStatus('Picnic plan reset for this house.');
  }

  function copySheet() {
    const text = formatPicnicOverlookSheet(active);
    const node = sheetRef.current;
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) {
      node?.focus();
      node?.select();
      setStatus('Clipboard unavailable. The picnic and sunset overlook sheet is selected in the box.');
      return;
    }
    void clipboard.writeText(text).then(
      () => setStatus('Picnic and sunset overlook sheet copied.'),
      () => {
        node?.focus();
        node?.select();
        setStatus('Clipboard unavailable. The picnic and sunset overlook sheet is selected in the box.');
      },
    );
  }

  return (
    <section
      data-bot="utah-picnic-overlooks-guide"
      data-house={scope}
      data-season={active.season}
      data-vibe={active.vibe}
      data-step-free={active.stepFree ? 'yes' : 'no'}
      data-group={active.groupSize}
      data-sleep-cap={cap}
      data-month={month ?? ''}
      data-storage-key={picnicStorageKey(scope)}
      aria-labelledby={titleId}
      className="mx-auto w-full max-w-3xl rounded-[28px] p-5 sm:p-7"
    >
      <style>{GUIDE_CSS}</style>
      <p
        data-bot="utah-picnic-overlooks-house"
        className="inline-flex rounded-full border border-[#e7d7c3] bg-white/70 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9a3412]"
      >
        {PICNIC_HOUSE_LABEL[scope]}
      </p>
      <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#9a3412]">{PICNIC_GUIDE_KICKER}</p>
      <h2 id={titleId} className="mt-2 font-display text-4xl leading-tight text-stone-900">
        {PICNIC_GUIDE_HEADING}
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">{PICNIC_GUIDE_LEDE}</p>
      <p data-bot="utah-picnic-overlooks-prep" className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">
        {picnicHousePrep(scope)}
      </p>
      <p data-bot="utah-picnic-overlooks-clock" className="mt-3 text-sm leading-relaxed text-stone-700">
        {clock}
      </p>

      <div className="picnic-notice mt-5 rounded-2xl px-4 py-4" data-bot="utah-picnic-overlooks-notice" role="note">
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#f0d7c4]">
          <Shield className="h-3.5 w-3.5" aria-hidden />
          Leave No Trace and canyon wildlife
        </p>
        <p data-bot="utah-picnic-overlooks-lnt" className="mt-3 text-sm leading-relaxed">
          {PICNIC_LNT_NOTICE}
        </p>
      </div>

      <div className="mt-6 grid gap-8">
        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9a3412]">Picnic season</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Picnic season">
            {PICNIC_SEASONS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={active.season === id}
                data-bot={`utah-picnic-season-${id}`}
                className={active.season === id ? chipOn : chipIdle}
                onClick={() => chooseSeason(id)}
              >
                {PICNIC_SEASON_GUIDE[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-picnic-overlooks-season-detail" className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">
            <span className="font-semibold text-stone-900">{season.span}. </span>
            {season.detail}
          </p>
        </fieldset>

        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9a3412]">Vibe</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Picnic vibe">
            <button
              type="button"
              aria-pressed={active.vibe === 'all'}
              data-bot="utah-picnic-vibe-all"
              className={active.vibe === 'all' ? chipOn : chipIdle}
              onClick={() => chooseVibe('all')}
            >
              {PICNIC_ALL_VIBES_LABEL}
            </button>
            {PICNIC_VIBES.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={active.vibe === id}
                data-bot={`utah-picnic-vibe-${id}`}
                className={active.vibe === id ? chipOn : chipIdle}
                onClick={() => chooseVibe(id)}
              >
                {PICNIC_VIBE_GUIDE[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-picnic-overlooks-vibe-detail" className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">
            <span className="font-semibold text-stone-900">{vibeLabel}. </span>
            {vibeDetail}
          </p>
        </fieldset>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9a3412]">Access</p>
          <button
            type="button"
            aria-pressed={active.stepFree}
            data-bot="utah-picnic-step-free"
            className={`mt-3 ${active.stepFree ? chipOn : chipIdle}`}
            onClick={() => commit({ ...active, stepFree: !active.stepFree })}
          >
            Stroller and step-free
          </button>
        </div>

        <div>
          <h3 className="font-display text-2xl text-stone-900">Picnic and sunset spots</h3>
          <div className="mt-4 grid gap-3">
            {spots.length === 0 ? (
              <p data-bot="utah-picnic-spot-empty" className="picnic-well rounded-2xl p-4 text-sm leading-relaxed text-stone-700">
                No picnic spot in this filter is step-free. The overlook roads are steep or seasonal. Verify the snow gates before a sunset drive.
              </p>
            ) : (
              spots.map((spot) => {
                const saved = active.spotIds.includes(spot.id);
                return (
                  <article
                    key={spot.id}
                    data-bot={`utah-picnic-spot-${spot.id}`}
                    data-saved={saved ? 'yes' : 'no'}
                    data-step-free={spot.stepFree ? 'yes' : 'no'}
                    className="picnic-well rounded-2xl p-4"
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9a3412]">{spot.area}</p>
                    <h4 className="mt-1 font-display text-2xl text-stone-900">{spot.name}</h4>
                    <p className="mt-3 text-sm leading-relaxed text-stone-700">{spot.summary}</p>
                    <p className="mt-2 text-sm leading-relaxed text-stone-600">{spot.seasonNote}</p>
                    <p className="mt-2 text-sm text-stone-600">
                      {spot.stepFree ? 'Paved, step-free access.' : 'Steep or seasonal road. Not a stroller plan.'}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        aria-pressed={saved}
                        data-bot={`utah-picnic-save-${spot.id}`}
                        aria-label={saved ? `Remove ${spot.name}` : `Save ${spot.name}`}
                        className={saved ? chipOn : chipIdle}
                        onClick={() => commit(togglePicnicSpot(active, spot.id))}
                      >
                        {saved ? 'On the sheet' : 'Add to sheet'}
                      </button>
                      <a
                        href={spot.mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-bot={`utah-picnic-map-${spot.id}`}
                        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#ddcbb6] bg-white px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-700"
                      >
                        <MapPin className="h-3.5 w-3.5" aria-hidden />
                        Google Maps search
                      </a>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>

        <div data-bot="utah-picnic-group" data-group={active.groupSize} data-sleep-cap={cap}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9a3412]">Picnic group</p>
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              aria-label="Fewer people"
              data-bot="utah-picnic-group-less"
              disabled={active.groupSize <= 1}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[#ddcbb6] bg-white text-stone-800 disabled:opacity-40"
              onClick={() => commit({ ...active, groupSize: active.groupSize - 1 })}
            >
              <Minus className="h-4 w-4" aria-hidden />
            </button>
            <p className="min-w-28 text-center">
              <span className="font-display text-4xl text-stone-900">{active.groupSize}</span>
              <span className="mt-1 block text-xs uppercase tracking-widest text-stone-500">people</span>
            </p>
            <button
              type="button"
              aria-label="More people"
              data-bot="utah-picnic-group-more"
              disabled={active.groupSize >= cap}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[#ddcbb6] bg-white text-stone-800 disabled:opacity-40"
              onClick={() => commit({ ...active, groupSize: active.groupSize + 1 })}
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <p className="mt-2 text-sm text-stone-600">Overnight cap for this stay: {cap}.</p>
          <p
            data-bot="utah-picnic-supplies"
            data-blankets={supplies.blankets}
            data-trash-bags={supplies.trashBags}
            data-water-bottles={supplies.waterBottles}
            className="mt-2 text-sm leading-relaxed text-stone-700"
          >
            {picnicSupplyLine(active.groupSize)}
          </p>
        </div>

        <fieldset data-bot="utah-picnic-overlooks-checks">
          <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9a3412]">Packing and cleanup</legend>
          <div className="mt-3 grid gap-2">
            {checks.map((item) => (
              <label key={item.id} className="picnic-well flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl px-3 py-3">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-[#3f2e22]"
                  checked={active.checklist[item.id]}
                  data-bot={`utah-picnic-check-${item.id}`}
                  onChange={() => commit(togglePicnicCheck(active, item.id))}
                />
                <span>
                  <span className="block text-sm font-semibold text-stone-900">{item.label}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-stone-600">{item.detail}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <label htmlFor={noteId} className="block">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9a3412]">Group notes</span>
          <textarea
            id={noteId}
            data-bot="utah-picnic-overlooks-note"
            value={active.note}
            maxLength={PICNIC_NOTE_LIMIT}
            rows={4}
            placeholder="Plans for the group. This note stays on this device."
            className="mt-2 w-full rounded-2xl px-3 py-3 text-sm leading-relaxed"
            onChange={(event) => commit({ ...active, note: event.target.value })}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="utah-picnic-overlooks-copy"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#3f2e22] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f8f1e7]"
            onClick={copySheet}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden />
            {PICNIC_COPY_LABEL}
          </button>
          <button
            type="button"
            data-bot="utah-picnic-overlooks-reset"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#ddcbb6] bg-white px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-700"
            onClick={resetPlan}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {PICNIC_RESET_LABEL}
          </button>
        </div>
        <p aria-live="polite" className="min-h-5 text-sm text-stone-600">
          {status}
        </p>

        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9a3412]">Picnic and sunset overlook sheet</span>
          <textarea
            ref={sheetRef}
            readOnly
            value={sheet}
            rows={14}
            data-bot="utah-picnic-overlooks-sheet"
            aria-label="Picnic and sunset overlook sheet"
            className="mt-2 w-full rounded-2xl px-3 py-3 text-sm leading-relaxed"
          />
        </label>
      </div>
    </section>
  );
}
