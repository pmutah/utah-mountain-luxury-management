import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw, Shield } from 'lucide-react';
import {
  BIRDING_ALL_HABITATS_DETAIL,
  BIRDING_ALL_HABITATS_LABEL,
  BIRDING_BOARDWALK_OFF,
  BIRDING_BOARDWALK_ON,
  BIRDING_COPY_LABEL,
  BIRDING_EMPTY_SITES,
  BIRDING_ETHICS_NOTICE,
  BIRDING_ETHICS_TITLE,
  BIRDING_GUIDE_HEADING,
  BIRDING_GUIDE_KICKER,
  BIRDING_GUIDE_LEDE,
  BIRDING_HABITAT_GUIDE,
  BIRDING_HABITATS,
  BIRDING_HOUSE_LABEL,
  BIRDING_NOTE_LIMIT,
  BIRDING_RESET_LABEL,
  BIRDING_SEASON_GUIDE,
  BIRDING_SEASONS,
  BIRDING_SHEET_TITLE,
  birdingChecks,
  birdingHousePrep,
  birdingOptics,
  birdingOpticsLine,
  birdingSleepCap,
  birdingStayClockLine,
  birdingStorageKey,
  defaultBirdingPlan,
  formatBirdingDaySheet,
  loadBirdingPlan,
  prepareBirdingPlan,
  resetBirdingPlan,
  resolveBirdingHouse,
  saveBirdingPlan,
  toggleBirdingCheck,
  toggleBirdingSite,
  visibleBirdingSites,
  type BirdingHabitatFilter,
  type BirdingHouseScope,
  type BirdingPlan,
  type BirdingSeason,
} from '../lib/utah-wildlife-birding';

export type { BirdingHouseScope };
export type UtahWildlifeBirdingGuideProps = { house?: BirdingHouseScope; month?: number };

/**
 * Dawn-marsh card. The guide sets its own paper so a dark page cannot wash
 * the type out. Motion stays off when the guest asks for less.
 */
const GUIDE_CSS = `
[data-bot="utah-wildlife-birding-guide"] {
  color: #14241c;
  background:
    radial-gradient(78% 42% at 100% 0%, rgba(30, 77, 56, 0.14), transparent 50%),
    linear-gradient(180deg, #f6f8f4 0%, #e4efe6 100%);
  border: 1px solid #c9ddd0;
  box-shadow: 0 18px 40px rgba(20, 36, 28, 0.08);
}
[data-bot="utah-wildlife-birding-guide"] .bird-well,
[data-bot="utah-wildlife-birding-guide"] textarea {
  background: rgba(255, 252, 247, 0.92);
  border: 1px solid #c9ddd0;
  color: #14241c;
}
[data-bot="utah-wildlife-birding-guide"] .bird-notice {
  background: #163028;
  color: #f4f7f4;
}
[data-bot="utah-wildlife-birding-guide"] .bird-choice {
  min-height: 44px;
  background: transparent;
  color: #1e3a2f;
  border: 1px solid #b7d0c2;
}
[data-bot="utah-wildlife-birding-guide"] .bird-choice.is-on {
  background: #1e4d38;
  color: #f4f7f4;
  border-color: #1e4d38;
}
[data-bot="utah-wildlife-birding-guide"] button:focus-visible,
[data-bot="utah-wildlife-birding-guide"] a:focus-visible,
[data-bot="utah-wildlife-birding-guide"] textarea:focus-visible,
[data-bot="utah-wildlife-birding-guide"] input:focus-visible {
  outline: 2px solid #0f766e;
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="utah-wildlife-birding-guide"] :is(a, button, textarea, input) {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="utah-wildlife-birding-guide"] *,
  [data-bot="utah-wildlife-birding-guide"] *::before,
  [data-bot="utah-wildlife-birding-guide"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipOn = 'bird-choice is-on rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]';
const chipIdle = 'bird-choice rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]';

function browserStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function UtahWildlifeBirdingGuide({ house = 'together', month }: UtahWildlifeBirdingGuideProps) {
  const scope = resolveBirdingHouse(house);
  const titleId = React.useId();
  const noteId = React.useId();
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const [plan, setPlan] = React.useState<BirdingPlan>(() => defaultBirdingPlan(scope, month));
  const [status, setStatus] = React.useState('');
  const active = plan.house === scope ? plan : defaultBirdingPlan(scope, month);

  React.useEffect(() => {
    const loaded = loadBirdingPlan(browserStorage(), scope, month);
    setPlan(loaded.plan);
    setStatus('');
  }, [scope, month]);

  const cap = birdingSleepCap(scope);
  const season = BIRDING_SEASON_GUIDE[active.season];
  const habitatLabel = active.habitat === 'all' ? BIRDING_ALL_HABITATS_LABEL : BIRDING_HABITAT_GUIDE[active.habitat].label;
  const habitatDetail = active.habitat === 'all' ? BIRDING_ALL_HABITATS_DETAIL : BIRDING_HABITAT_GUIDE[active.habitat].detail;
  const checks = birdingChecks(scope, active.groupSize);
  const optics = birdingOptics(active.groupSize);
  const sites = visibleBirdingSites(active.habitat, active.boardwalk);
  const sheet = formatBirdingDaySheet(active);
  const clock = birdingStayClockLine(scope);

  function commit(next: BirdingPlan) {
    const clean = prepareBirdingPlan({ ...next, house: scope }, month);
    setPlan(clean);
    saveBirdingPlan(browserStorage(), clean, month);
    setStatus('');
  }

  function chooseSeason(next: BirdingSeason) {
    commit({ ...active, season: next });
  }

  function chooseHabitat(next: BirdingHabitatFilter) {
    commit({ ...active, habitat: next });
  }

  function resetPlan() {
    setPlan(resetBirdingPlan(browserStorage(), scope, month));
    setStatus('Birding plan reset for this house.');
  }

  function copySheet() {
    const text = formatBirdingDaySheet(active);
    const node = sheetRef.current;
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) {
      node?.focus();
      node?.select();
      setStatus('Clipboard unavailable. The birding and wildlife watching day sheet is selected in the box.');
      return;
    }
    void clipboard.writeText(text).then(
      () => setStatus('Birding and wildlife watching day sheet copied.'),
      () => {
        node?.focus();
        node?.select();
        setStatus('Clipboard unavailable. The birding and wildlife watching day sheet is selected in the box.');
      },
    );
  }

  return (
    <section
      data-bot="utah-wildlife-birding-guide"
      data-house={scope}
      data-season={active.season}
      data-habitat={active.habitat}
      data-boardwalk={active.boardwalk ? 'yes' : 'no'}
      data-group={active.groupSize}
      data-sleep-cap={cap}
      data-month={month ?? ''}
      data-storage-key={birdingStorageKey(scope)}
      aria-labelledby={titleId}
      className="mx-auto w-full max-w-3xl rounded-[28px] p-5 sm:p-7"
    >
      <style>{GUIDE_CSS}</style>
      <p
        data-bot="utah-wildlife-birding-house"
        className="inline-flex rounded-full border border-[#c9ddd0] bg-white/70 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1e4d38]"
      >
        {BIRDING_HOUSE_LABEL[scope]}
      </p>
      <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#1e4d38]">{BIRDING_GUIDE_KICKER}</p>
      <h2 id={titleId} className="mt-2 font-display text-4xl leading-tight text-[#14241c]">
        {BIRDING_GUIDE_HEADING}
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#24382e]">{BIRDING_GUIDE_LEDE}</p>
      <p data-bot="utah-wildlife-birding-prep" className="mt-3 max-w-3xl text-sm leading-relaxed text-[#24382e]">
        {birdingHousePrep(scope)}
      </p>
      <p data-bot="utah-wildlife-birding-clock" className="mt-3 text-sm leading-relaxed text-[#24382e]">
        {clock}
      </p>

      <div className="bird-notice mt-5 rounded-2xl px-4 py-4" data-bot="utah-wildlife-birding-ethics" role="note">
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#d5ebe0]">
          <Shield className="h-3.5 w-3.5" aria-hidden />
          {BIRDING_ETHICS_TITLE}
        </p>
        <p data-bot="utah-wildlife-birding-ethics-copy" className="mt-3 text-sm leading-relaxed">
          {BIRDING_ETHICS_NOTICE}
        </p>
      </div>

      <div className="mt-6 grid gap-8">
        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1e4d38]">Migration window</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Migration window">
            {BIRDING_SEASONS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={active.season === id}
                data-bot={`utah-wildlife-birding-season-${id}`}
                className={active.season === id ? chipOn : chipIdle}
                onClick={() => chooseSeason(id)}
              >
                {BIRDING_SEASON_GUIDE[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-wildlife-birding-season-detail" className="mt-3 max-w-3xl text-sm leading-relaxed text-[#24382e]">
            <span className="font-semibold text-[#14241c]">{season.span}. </span>
            {season.detail}
          </p>
        </fieldset>

        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1e4d38]">Habitat</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Habitat">
            <button
              type="button"
              aria-pressed={active.habitat === 'all'}
              data-bot="utah-wildlife-birding-habitat-all"
              className={active.habitat === 'all' ? chipOn : chipIdle}
              onClick={() => chooseHabitat('all')}
            >
              {BIRDING_ALL_HABITATS_LABEL}
            </button>
            {BIRDING_HABITATS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={active.habitat === id}
                data-bot={`utah-wildlife-birding-habitat-${id}`}
                className={active.habitat === id ? chipOn : chipIdle}
                onClick={() => chooseHabitat(id)}
              >
                {BIRDING_HABITAT_GUIDE[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-wildlife-birding-habitat-detail" className="mt-3 max-w-3xl text-sm leading-relaxed text-[#24382e]">
            <span className="font-semibold text-[#14241c]">{habitatLabel}. </span>
            {habitatDetail}
          </p>
        </fieldset>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1e4d38]">Access</p>
          <button
            type="button"
            aria-pressed={active.boardwalk}
            data-bot="utah-wildlife-birding-boardwalk"
            className={`mt-3 ${active.boardwalk ? chipOn : chipIdle}`}
            onClick={() => commit({ ...active, boardwalk: !active.boardwalk })}
          >
            Flat and boardwalk access
          </button>
          <p data-bot="utah-wildlife-birding-boardwalk-detail" className="mt-3 max-w-3xl text-sm leading-relaxed text-[#24382e]">
            {active.boardwalk ? BIRDING_BOARDWALK_ON : BIRDING_BOARDWALK_OFF}
          </p>
        </div>

        <div>
          <h3 className="font-display text-2xl text-[#14241c]">Birding and wildlife stops</h3>
          <div className="mt-4 grid gap-3">
            {sites.length === 0 ? (
              <p data-bot="utah-wildlife-birding-site-empty" className="bird-well rounded-2xl p-4 text-sm leading-relaxed text-[#24382e]">
                {BIRDING_EMPTY_SITES}
              </p>
            ) : (
              sites.map((site) => {
                const saved = active.siteIds.includes(site.id);
                return (
                  <article
                    key={site.id}
                    data-bot={`utah-wildlife-birding-site-${site.id}`}
                    data-saved={saved ? 'yes' : 'no'}
                    data-boardwalk={site.boardwalk ? 'yes' : 'no'}
                    data-habitat={site.habitat}
                    className="bird-well rounded-2xl p-4"
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1e4d38]">
                      {site.area}
                      <span className="mx-2 text-[#8aa898]" aria-hidden>
                        /
                      </span>
                      {BIRDING_HABITAT_GUIDE[site.habitat].label}
                    </p>
                    <h4 className="mt-1 font-display text-2xl text-[#14241c]">{site.name}</h4>
                    <p className="mt-3 text-sm leading-relaxed text-[#24382e]">{site.summary}</p>
                    <p className="mt-2 text-sm leading-relaxed text-[#3d4f45]">{site.seasonNote}</p>
                    <p className="mt-2 text-sm text-[#3d4f45]">
                      {site.boardwalk ? 'Flat boardwalk or paved path.' : 'Uneven ground, seasonal mud, or a driving tour. Not a boardwalk plan.'}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        aria-pressed={saved}
                        data-bot={`utah-wildlife-birding-save-${site.id}`}
                        aria-label={saved ? `Remove ${site.name}` : `Save ${site.name}`}
                        className={saved ? chipOn : chipIdle}
                        onClick={() => commit(toggleBirdingSite(active, site.id))}
                      >
                        {saved ? 'On the sheet' : 'Add to sheet'}
                      </button>
                      <a
                        href={site.mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-bot={`utah-wildlife-birding-map-${site.id}`}
                        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#b7d0c2] bg-white px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1e3a2f]"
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

        <div data-bot="utah-wildlife-birding-group" data-group={active.groupSize} data-sleep-cap={cap}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1e4d38]">Birding party</p>
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              aria-label="Fewer people"
              data-bot="utah-wildlife-birding-group-less"
              disabled={active.groupSize <= 1}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[#b7d0c2] bg-white text-[#14241c] disabled:opacity-40"
              onClick={() => commit({ ...active, groupSize: active.groupSize - 1 })}
            >
              <Minus className="h-4 w-4" aria-hidden />
            </button>
            <p className="min-w-28 text-center">
              <span className="font-display text-4xl text-[#14241c]">{active.groupSize}</span>
              <span className="mt-1 block text-xs uppercase tracking-widest text-[#3d4f45]">people</span>
            </p>
            <button
              type="button"
              aria-label="More people"
              data-bot="utah-wildlife-birding-group-more"
              disabled={active.groupSize >= cap}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[#b7d0c2] bg-white text-[#14241c] disabled:opacity-40"
              onClick={() => commit({ ...active, groupSize: active.groupSize + 1 })}
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <p className="mt-2 text-sm text-[#3d4f45]">Overnight cap for this stay: {cap}.</p>
          <p
            data-bot="utah-wildlife-birding-optics"
            data-binoculars={optics.binoculars}
            data-scopes={optics.scopes}
            data-layers={optics.layers}
            className="mt-2 text-sm leading-relaxed text-[#24382e]"
          >
            {birdingOpticsLine(active.groupSize)}
          </p>
        </div>

        <fieldset data-bot="utah-wildlife-birding-checks">
          <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1e4d38]">Field optics and layers</legend>
          <div className="mt-3 grid gap-2">
            {checks.map((item) => (
              <label key={item.id} className="bird-well flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl px-3 py-3">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-[#1e4d38]"
                  checked={active.checklist[item.id]}
                  data-bot={`utah-wildlife-birding-check-${item.id}`}
                  onChange={() => commit(toggleBirdingCheck(active, item.id))}
                />
                <span>
                  <span className="block text-sm font-semibold text-[#14241c]">{item.label}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-[#3d4f45]">{item.detail}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <label htmlFor={noteId} className="block">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1e4d38]">Field notes</span>
          <textarea
            id={noteId}
            data-bot="utah-wildlife-birding-note"
            value={active.note}
            maxLength={BIRDING_NOTE_LIMIT}
            rows={4}
            placeholder="Field notes for the group. This note stays on this device."
            className="mt-2 w-full rounded-2xl px-3 py-3 text-sm leading-relaxed"
            onChange={(event) => commit({ ...active, note: event.target.value })}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="utah-wildlife-birding-copy"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#1e4d38] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f4f7f4]"
            onClick={copySheet}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden />
            {BIRDING_COPY_LABEL}
          </button>
          <button
            type="button"
            data-bot="utah-wildlife-birding-reset"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#b7d0c2] bg-white px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1e3a2f]"
            onClick={resetPlan}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {BIRDING_RESET_LABEL}
          </button>
        </div>
        <p aria-live="polite" className="min-h-5 text-sm text-[#3d4f45]">
          {status}
        </p>

        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1e4d38]">{BIRDING_SHEET_TITLE}</span>
          <textarea
            ref={sheetRef}
            readOnly
            value={sheet}
            rows={14}
            data-bot="utah-wildlife-birding-sheet"
            aria-label="Birding and wildlife watching day sheet"
            className="mt-2 w-full rounded-2xl px-3 py-3 text-sm leading-relaxed"
          />
        </label>
      </div>
    </section>
  );
}
