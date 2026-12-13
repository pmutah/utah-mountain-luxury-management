import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw, Shield } from 'lucide-react';
import {
  ANGLING_COPY_LABEL,
  ANGLING_GUIDE_HEADING,
  ANGLING_GUIDE_KICKER,
  ANGLING_HOUSE_LABEL,
  ANGLING_LICENSE_NOTICE,
  ANGLING_NOTE_LIMIT,
  ANGLING_REACHES,
  ANGLING_RESET_LABEL,
  ANGLING_SEASON_GUIDE,
  ANGLING_SEASONS,
  ANGLING_STEWARDSHIP_NOTICE,
  ANGLING_STYLE_GUIDE,
  ANGLING_STYLES,
  ANGLING_WADING_NOTICE,
  anglingBaseCamp,
  anglingChecks,
  anglingSleepCap,
  anglingStayClockLine,
  anglingStorageKey,
  defaultAnglingPlan,
  formatAnglersDaySheet,
  loadAnglingPlan,
  prepareAnglingPlan,
  resetAnglingPlan,
  resolveAnglingHouse,
  saveAnglingPlan,
  toggleAnglingCheck,
  toggleAnglingReach,
  type AnglingHouseScope,
  type AnglingPlan,
  type AnglingSeason,
  type AnglingStyle,
} from '../lib/provo-river-angling';

export type { AnglingHouseScope };
export type ProvoRiverAnglingGuideProps = { house?: AnglingHouseScope; month?: number };

/**
 * Stone and river-ink card. The guide sets its own paper so a dark page
 * cannot wash the type out. Motion stays off when the guest asks for less.
 */
const GUIDE_CSS = `
[data-bot="provo-river-angling-guide"] {
  color: #1c1917;
  background:
    radial-gradient(80% 40% at 100% 0%, rgba(36, 92, 90, 0.14), transparent 46%),
    linear-gradient(180deg, #f7f3ea 0%, #efe6d6 100%);
  border: 1px solid #e4d9c8;
  box-shadow: 0 18px 40px rgba(28, 51, 48, 0.08);
}
[data-bot="provo-river-angling-guide"] .angling-well,
[data-bot="provo-river-angling-guide"] textarea {
  background: rgba(255, 252, 247, 0.86);
  border: 1px solid #e4d9c8;
  color: #1c1917;
}
[data-bot="provo-river-angling-guide"] .angling-notice {
  background: #1c3330;
  color: #f6f1e7;
}
[data-bot="provo-river-angling-guide"] .angling-choice {
  min-height: 44px;
  background: transparent;
  color: #44403c;
  border: 1px solid #d6cbb8;
}
[data-bot="provo-river-angling-guide"] .angling-choice.is-on {
  background: #1c3330;
  color: #f6f1e7;
  border-color: #1c3330;
}
[data-bot="provo-river-angling-guide"] button:focus-visible,
[data-bot="provo-river-angling-guide"] a:focus-visible,
[data-bot="provo-river-angling-guide"] textarea:focus-visible,
[data-bot="provo-river-angling-guide"] input:focus-visible {
  outline: 2px solid #245c5a;
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="provo-river-angling-guide"] :is(a, button, textarea, input) {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="provo-river-angling-guide"] *,
  [data-bot="provo-river-angling-guide"] *::before,
  [data-bot="provo-river-angling-guide"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipOn = 'angling-choice is-on rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]';
const chipIdle = 'angling-choice rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]';

const NOTICE_COPY = [
  { id: 'license', text: ANGLING_LICENSE_NOTICE },
  { id: 'wading', text: ANGLING_WADING_NOTICE },
  { id: 'stewardship', text: ANGLING_STEWARDSHIP_NOTICE },
] as const;

function browserStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function ProvoRiverAnglingGuide({ house = 'together', month }: ProvoRiverAnglingGuideProps) {
  const scope = resolveAnglingHouse(house);
  const titleId = React.useId();
  const noteId = React.useId();
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const [plan, setPlan] = React.useState<AnglingPlan>(() => defaultAnglingPlan(scope, month));
  const [status, setStatus] = React.useState('');
  const active = plan.house === scope ? plan : defaultAnglingPlan(scope, month);

  React.useEffect(() => {
    const loaded = loadAnglingPlan(browserStorage(), scope, month);
    setPlan(loaded.plan);
    setStatus('');
  }, [scope, month]);

  const cap = anglingSleepCap(scope);
  const season = ANGLING_SEASON_GUIDE[active.season];
  const style = ANGLING_STYLE_GUIDE[active.style];
  const checks = anglingChecks(scope);
  const sheet = formatAnglersDaySheet(active);
  const clock = anglingStayClockLine(scope);

  function commit(next: AnglingPlan) {
    const clean = prepareAnglingPlan({ ...next, house: scope }, month);
    setPlan(clean);
    saveAnglingPlan(browserStorage(), clean, month);
    setStatus('');
  }

  function chooseSeason(next: AnglingSeason) {
    commit({ ...active, season: next });
  }

  function chooseStyle(next: AnglingStyle) {
    commit({ ...active, style: next });
  }

  function resetPlan() {
    setPlan(resetAnglingPlan(browserStorage(), scope, month));
    setStatus('Angling plan reset for this house.');
  }

  function copySheet() {
    const text = formatAnglersDaySheet(active);
    const node = sheetRef.current;
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) {
      node?.focus();
      node?.select();
      setStatus("Clipboard unavailable. The angler's day sheet is selected in the box.");
      return;
    }
    void clipboard.writeText(text).then(
      () => setStatus("Angler's day sheet copied."),
      () => {
        node?.focus();
        node?.select();
        setStatus("Clipboard unavailable. The angler's day sheet is selected in the box.");
      },
    );
  }

  return (
    <section
      data-bot="provo-river-angling-guide"
      data-house={scope}
      data-season={active.season}
      data-style={active.style}
      data-anglers={active.anglers}
      data-sleep-cap={cap}
      data-month={month ?? ''}
      data-storage-key={anglingStorageKey(scope)}
      aria-labelledby={titleId}
      className="mx-auto w-full max-w-3xl rounded-[28px] p-5 sm:p-7"
    >
      <style>{GUIDE_CSS}</style>
      <p
        data-bot="provo-river-angling-house"
        className="inline-flex rounded-full border border-[#e4d9c8] bg-white/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#245c5a]"
      >
        {ANGLING_HOUSE_LABEL[scope]}
      </p>
      <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6a3b]">{ANGLING_GUIDE_KICKER}</p>
      <h2 id={titleId} className="mt-2 font-display text-4xl leading-tight text-stone-900">
        {ANGLING_GUIDE_HEADING}
      </h2>
      <p data-bot="provo-river-angling-base" className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">
        {anglingBaseCamp(scope)}
      </p>
      <p data-bot="provo-river-angling-clock" className="mt-3 text-sm leading-relaxed text-stone-700">
        {clock}
      </p>

      <div className="angling-notice mt-5 rounded-2xl px-4 py-4" data-bot="provo-river-angling-notice" role="note">
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#d7ebe6]">
          <Shield className="h-3.5 w-3.5" aria-hidden />
          Safety, licensing, and stewardship
        </p>
        {NOTICE_COPY.map((notice) => (
          <p key={notice.id} data-bot={`provo-river-angling-${notice.id}`} className="mt-3 text-sm leading-relaxed">
            {notice.text}
          </p>
        ))}
      </div>

      <div className="mt-6 grid gap-8">
        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8a6a3b]">Season</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Angling season">
            {ANGLING_SEASONS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={active.season === id}
                data-bot={`provo-river-season-${id}`}
                className={active.season === id ? chipOn : chipIdle}
                onClick={() => chooseSeason(id)}
              >
                {ANGLING_SEASON_GUIDE[id].label}
              </button>
            ))}
          </div>
          <p data-bot="provo-river-angling-season-detail" className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">
            <span className="font-semibold text-stone-900">{season.span}. </span>
            {season.detail}
          </p>
        </fieldset>

        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8a6a3b]">Experience</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Angling experience">
            {ANGLING_STYLES.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={active.style === id}
                data-bot={`provo-river-style-${id}`}
                className={active.style === id ? chipOn : chipIdle}
                onClick={() => chooseStyle(id)}
              >
                {ANGLING_STYLE_GUIDE[id].label}
              </button>
            ))}
          </div>
          <p data-bot="provo-river-angling-style-detail" className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">
            {style.detail}
          </p>
        </fieldset>

        <div data-bot="provo-river-angling-anglers" data-anglers={active.anglers} data-sleep-cap={cap}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8a6a3b]">Anglers</p>
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              aria-label="Fewer anglers"
              disabled={active.anglers <= 1}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[#d6cbb8] bg-white text-stone-800 disabled:opacity-40"
              onClick={() => commit({ ...active, anglers: active.anglers - 1 })}
            >
              <Minus className="h-4 w-4" aria-hidden />
            </button>
            <p className="min-w-28 text-center">
              <span className="font-display text-4xl text-stone-900">{active.anglers}</span>
              <span className="mt-1 block text-xs uppercase tracking-widest text-stone-500">anglers</span>
            </p>
            <button
              type="button"
              aria-label="More anglers"
              disabled={active.anglers >= cap}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[#d6cbb8] bg-white text-stone-800 disabled:opacity-40"
              onClick={() => commit({ ...active, anglers: active.anglers + 1 })}
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <p className="mt-2 text-sm text-stone-600">Overnight cap for this stay: {cap}.</p>
        </div>

        <div>
          <h3 className="font-display text-2xl text-stone-900">Water reaches</h3>
          <div className="mt-4 grid gap-3">
            {ANGLING_REACHES.map((reach) => {
              const saved = active.reachIds.includes(reach.id);
              return (
                <article
                  key={reach.id}
                  data-bot={`provo-river-reach-${reach.id}`}
                  data-saved={saved ? 'yes' : 'no'}
                  className="angling-well rounded-2xl p-4"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8a6a3b]">{reach.area}</p>
                  <h4 className="mt-1 font-display text-2xl text-stone-900">{reach.name}</h4>
                  <p className="mt-3 text-sm leading-relaxed text-stone-700">{reach.summary}</p>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600">{reach.seasonNote}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={saved}
                      data-bot={`provo-river-save-${reach.id}`}
                      aria-label={saved ? `Remove ${reach.name}` : `Save ${reach.name}`}
                      className={saved ? chipOn : chipIdle}
                      onClick={() => commit(toggleAnglingReach(active, reach.id))}
                    >
                      {saved ? 'On the sheet' : 'Add to sheet'}
                    </button>
                    <a
                      href={reach.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-bot={`provo-river-map-${reach.id}`}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#d6cbb8] bg-white px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-700"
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

        <fieldset data-bot="provo-river-angling-checks">
          <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8a6a3b]">Gear and stewardship</legend>
          <div className="mt-3 grid gap-2">
            {checks.map((item) => (
              <label
                key={item.id}
                className="angling-well flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl px-3 py-3"
              >
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-[#1c3330]"
                  checked={active.checklist[item.id]}
                  data-bot={`provo-river-check-${item.id}`}
                  onChange={() => commit(toggleAnglingCheck(active, item.id))}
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
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8a6a3b]">Trip notes</span>
          <textarea
            id={noteId}
            data-bot="provo-river-angling-note"
            value={active.note}
            maxLength={ANGLING_NOTE_LIMIT}
            rows={4}
            placeholder="Plans for the group. This note stays on this device."
            className="mt-2 w-full rounded-2xl px-3 py-3 text-sm leading-relaxed"
            onChange={(event) => commit({ ...active, note: event.target.value })}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="provo-river-angling-copy"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#1c3330] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f6f1e7]"
            onClick={copySheet}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden />
            {ANGLING_COPY_LABEL}
          </button>
          <button
            type="button"
            data-bot="provo-river-angling-reset"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#d6cbb8] bg-white px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-700"
            onClick={resetPlan}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {ANGLING_RESET_LABEL}
          </button>
        </div>
        <p aria-live="polite" className="min-h-5 text-sm text-stone-600">
          {status}
        </p>

        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8a6a3b]">Angler&apos;s day sheet</span>
          <textarea
            ref={sheetRef}
            readOnly
            value={sheet}
            rows={14}
            data-bot="provo-river-angling-sheet"
            aria-label="Angler's day sheet"
            className="mt-2 w-full rounded-2xl px-3 py-3 text-sm leading-relaxed"
          />
        </label>
      </div>
    </section>
  );
}
