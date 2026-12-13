import * as React from 'react';
import { Copy } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import { SUNDAY_HOURS_REMINDER } from '../lib/canyon-provisions';
import {
  CELEBRATION_DIETARY_LABEL,
  CELEBRATION_DIETARY_NEEDS,
  CELEBRATION_HOUSES,
  CELEBRATION_MEAL_SLOTS,
  CELEBRATION_MEAL_STYLE_LABEL,
  CELEBRATION_MEAL_STYLES,
  CELEBRATION_OCCASION_LABEL,
  CELEBRATION_OCCASIONS,
  MAX_CELEBRATION_NIGHTS,
  MIN_CELEBRATION_NIGHTS,
  HOST_NAME_LIMIT,
  MENU_NOTE_LIMIT,
  boardHasSunday,
  celebrationBrief,
  celebrationContext,
  celebrationHouseLabel,
  createCelebrationBoard,
  hostShares,
  isCelebrationHouse,
  loadCelebrationBoard,
  resetCelebrationBoard,
  rotationBalance,
  saveCelebrationBoard,
  setArrivalDate,
  setDietaryCount,
  setNights,
  setOccasion,
  setPartySize,
  setSundayShopping,
  slotLabel,
  updateMealSlot,
} from '../lib/celebration-dining';
import type {
  CelebrationBoard,
  CelebrationDietaryNeed,
  CelebrationHouse,
  CelebrationMealSlot,
  RotationNight,
} from '../lib/celebration-dining';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const PLANNER_CSS = `
[data-bot="celebration-dining-planner"] {
  color: var(--uml-ink);
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 16%, transparent), transparent 180px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="celebration-dining-planner"] .celebration-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="celebration-dining-planner"] :is(button, input, select, textarea):focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="celebration-dining-planner"] button,
  [data-bot="celebration-dining-planner"] input,
  [data-bot="celebration-dining-planner"] select {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="celebration-dining-planner"] *,
  [data-bot="celebration-dining-planner"] *::before,
  [data-bot="celebration-dining-planner"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';

export type CelebrationDiningPlannerProps = {
  house?: HouseId | 'together';
};

function chipClass(on: boolean): string {
  if (on) {
    return `rounded-full bg-[var(--uml-gold)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--uml-gold-ink)] ${FOCUS}`;
  }
  return `rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)] ${FOCUS}`;
}

const fieldClass = `mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`;

function nightChoices(): number[] {
  const counts: number[] = [];
  for (let count = MIN_CELEBRATION_NIGHTS; count <= MAX_CELEBRATION_NIGHTS; count += 1) counts.push(count);
  return counts;
}

export function CelebrationDiningPlanner({ house }: CelebrationDiningPlannerProps) {
  const controlled = isCelebrationHouse(house);
  const [picked, setPicked] = React.useState<CelebrationHouse>(isCelebrationHouse(house) ? house : 'river');
  const active: CelebrationHouse = isCelebrationHouse(house) ? house : picked;
  const [board, setBoard] = React.useState<CelebrationBoard>(() => createCelebrationBoard({ house: active }));
  const [readyHouse, setReadyHouse] = React.useState<CelebrationHouse | null>(null);
  const [notice, setNotice] = React.useState('');
  const briefRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    setBoard(loadCelebrationBoard(window.localStorage, active));
    setReadyHouse(active);
  }, [active]);

  React.useEffect(() => {
    if (readyHouse !== active || board.house !== active) return;
    saveCelebrationBoard(window.localStorage, board);
  }, [active, board, readyHouse]);

  const shown = board.house === active ? board : createCelebrationBoard({ house: active });
  const context = celebrationContext(shown.house);
  const brief = celebrationBrief(shown);
  const balance = rotationBalance(shown);
  const shares = hostShares(shown);
  const sunday = boardHasSunday(shown);

  function commit(next: CelebrationBoard) {
    setBoard(next);
    setNotice('');
  }

  function chooseHouse(next: CelebrationHouse) {
    if (controlled) return;
    setPicked(next);
    setNotice('');
  }

  async function copyBrief() {
    const node = briefRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setNotice('Copied. Paste it into the family text or send it to Nora.');
    } catch {
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The brief is selected in the box.');
    }
  }

  function resetBoard() {
    setBoard(resetCelebrationBoard(window.localStorage, active));
    setNotice('Board reset.');
  }

  return (
    <section
      data-bot="celebration-dining-planner"
      data-themes="alpine-pine fresh-snow"
      data-house={shown.house}
      data-controlled={controlled ? 'yes' : 'no'}
      data-occasion={shown.occasion}
      data-nights={shown.nights}
      data-party={shown.partySize}
      data-sleeps={context.sleeps}
      data-sunday={sunday ? 'yes' : 'no'}
      className="rounded-[28px] p-5 text-[var(--uml-ink)] sm:p-7"
      aria-labelledby="celebration-dining-title"
    >
      <style>{PLANNER_CSS}</style>
      <p className="uml-kicker">Celebration dining</p>
      <h2 id="celebration-dining-title" className="mt-2 font-display text-4xl text-[var(--uml-ink)]">
        Group meal rotation
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
        Divide arrival dinners and the next morning&rsquo;s breakfast across the host families. Allergy counts stay on
        the brief so nobody is missed when the note goes to the group text or to Nora.
      </p>
      <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="celebration-dining-house">
        {context.label}
      </p>
      <p className="uml-num mt-1 text-sm text-[var(--uml-gold)]" data-bot="celebration-dining-sleeps">
        Sleeps {context.sleeps}
      </p>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="celebration-dining-kitchen">
        {context.kitchen}
      </p>
      <p className="mt-2 max-w-3xl whitespace-pre-wrap text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="celebration-dining-grounds">
        {context.grounds}
      </p>
      {context.setting ? (
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="celebration-dining-setting">
          {context.setting}
        </p>
      ) : null}
      <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="celebration-dining-clocks">
        {context.checkIn ? `Check-in ${context.checkIn}.` : ''} {context.checkOut ? `Check-out ${context.checkOut}.` : ''}
      </p>

      {controlled ? null : (
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
          {CELEBRATION_HOUSES.map((id) => (
            <button
              key={id}
              type="button"
              data-bot={`celebration-dining-house-${id}`}
              aria-pressed={active === id}
              onClick={() => chooseHouse(id)}
              className={chipClass(active === id)}
            >
              {celebrationHouseLabel(id)}
            </button>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Occasion">
        {CELEBRATION_OCCASIONS.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`celebration-dining-occasion-${id}`}
            aria-pressed={shown.occasion === id}
            onClick={() => commit(setOccasion(shown, id))}
            className={chipClass(shown.occasion === id)}
          >
            {CELEBRATION_OCCASION_LABEL[id]}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-[var(--uml-muted)]">Switching the occasion resets meal styles and keeps hosts and notes.</p>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Nights">
        {nightChoices().map((count) => (
          <button
            key={count}
            type="button"
            data-bot={`celebration-dining-nights-${count}`}
            aria-pressed={shown.nights === count}
            onClick={() => commit(setNights(shown, count))}
            className={chipClass(shown.nights === count)}
          >
            {count} nights
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="celebration-dining-party">
          Party size
          <input
            id="celebration-dining-party"
            data-bot="celebration-dining-party"
            className={fieldClass}
            type="number"
            inputMode="numeric"
            min={1}
            max={context.sleeps}
            step={1}
            value={shown.partySize}
            onChange={(event) => commit(setPartySize(shown, event.target.value === '' ? '' : Number(event.target.value)))}
          />
        </label>
        <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="celebration-dining-arrival">
          Arrival date
          <input
            id="celebration-dining-arrival"
            data-bot="celebration-dining-arrival"
            className={fieldClass}
            type="date"
            value={shown.arrivalDate ?? ''}
            onChange={(event) => commit(setArrivalDate(shown, event.target.value))}
          />
        </label>
      </div>
      <p className="mt-2 text-xs text-[var(--uml-muted)]">The party cannot pass the published sleep count. Dinner is arrival evening. Breakfast is the next morning.</p>

      <label className="mt-4 flex min-h-11 items-center gap-3 text-sm text-[var(--uml-ink)]" htmlFor="celebration-dining-sunday-shopping">
        <input
          id="celebration-dining-sunday-shopping"
          data-bot="celebration-dining-sunday-shopping"
          type="checkbox"
          className={FOCUS}
          checked={shown.sundayShopping}
          onChange={(event) => commit(setSundayShopping(shown, event.target.checked))}
        />
        Sunday shopping is on this board
      </label>

      <fieldset className="mt-5" data-bot="celebration-dining-dietary">
        <legend className="font-display text-2xl text-[var(--uml-ink)]">Dietary headcount</legend>
        <p className="mt-1 text-xs text-[var(--uml-muted)]">One guest can count in more than one row. None of the counts can pass the party size.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {CELEBRATION_DIETARY_NEEDS.map((need) => (
            <DietaryField
              key={need}
              need={need}
              value={shown.dietary[need]}
              max={shown.partySize}
              onChange={(value) => commit(setDietaryCount(shown, need, value))}
            />
          ))}
        </div>
      </fieldset>

      <div className="celebration-well mt-5 rounded-2xl px-4 py-3" data-bot="celebration-dining-balance">
        <p className="text-sm leading-relaxed text-[var(--uml-ink)]">{balance.line}</p>
        <ul className="mt-2 grid gap-1 text-sm text-[var(--uml-muted)]">
          {shares.map((share) => (
            <li key={`${share.assigned ? 'named' : 'open'}-${share.host}`} data-bot="celebration-dining-share">
              {share.host}: {share.dinners} {share.dinners === 1 ? 'dinner' : 'dinners'}, {share.breakfasts}{' '}
              {share.breakfasts === 1 ? 'breakfast' : 'breakfasts'}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5 grid gap-4">
        {shown.rotation.map((night) => (
          <NightCard
            key={night.night}
            night={night}
            nights={shown.nights}
            onChange={(slot, patch) => commit(updateMealSlot(shown, night.night, slot, patch))}
          />
        ))}
      </div>

      {sunday ? (
        <p className="mt-5 text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="celebration-dining-sunday-reminder">
          {SUNDAY_HOURS_REMINDER}
        </p>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          data-bot="celebration-dining-copy"
          onClick={() => void copyBrief()}
          className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)] ${FOCUS}`}
        >
          <Copy className="h-4 w-4" aria-hidden />
          Copy meal brief
        </button>
        <button
          type="button"
          data-bot="celebration-dining-reset"
          onClick={resetBoard}
          className={`inline-flex min-h-11 items-center rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`}
        >
          Reset board
        </button>
      </div>
      {notice ? (
        <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="celebration-dining-copy-status" aria-live="polite">
          {notice}
        </p>
      ) : null}

      <h3 className="mt-6 font-display text-2xl text-[var(--uml-ink)]">Group meal and caterer brief</h3>
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={14}
        aria-label="Group meal and caterer brief"
        data-bot="celebration-dining-brief"
        className={`mt-3 max-h-80 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 text-xs leading-relaxed text-[var(--uml-ink)] ${FOCUS}`}
      />
    </section>
  );
}

function DietaryField({
  need,
  value,
  max,
  onChange,
}: {
  need: CelebrationDietaryNeed;
  value: number;
  max: number;
  onChange: (value: number | '') => void;
}) {
  return (
    <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor={`celebration-dining-dietary-${need}`}>
      {CELEBRATION_DIETARY_LABEL[need]}
      <input
        id={`celebration-dining-dietary-${need}`}
        data-bot={`celebration-dining-dietary-${need}`}
        className={fieldClass}
        type="number"
        inputMode="numeric"
        min={0}
        max={max}
        step={1}
        value={value}
        onChange={(event) => onChange(event.target.value === '' ? '' : Number(event.target.value))}
      />
    </label>
  );
}

function NightCard({
  night,
  nights,
  onChange,
}: {
  night: RotationNight;
  nights: number;
  onChange: (slot: CelebrationMealSlot, patch: { host?: string; style?: string; note?: string; sundayPrep?: boolean }) => void;
}) {
  return (
    <article
      className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4"
      data-bot={`celebration-dining-night-${night.night}`}
    >
      <h3 className="font-display text-2xl text-[var(--uml-ink)]">Night {night.night}</h3>
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        {CELEBRATION_MEAL_SLOTS.map((slot) => (
          <SlotFields
            key={slot}
            night={night.night}
            nights={nights}
            slot={slot}
            plan={night[slot]}
            onChange={(patch) => onChange(slot, patch)}
          />
        ))}
      </div>
    </article>
  );
}

function SlotFields({
  night,
  nights,
  slot,
  plan,
  onChange,
}: {
  night: number;
  nights: number;
  slot: CelebrationMealSlot;
  plan: RotationNight['dinner'];
  onChange: (patch: { host?: string; style?: string; note?: string; sundayPrep?: boolean }) => void;
}) {
  const title = slotLabel(night, nights, slot);
  return (
    <fieldset className="celebration-well rounded-2xl p-3" data-bot={`celebration-dining-slot-${slot}-${night}`}>
      <legend className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold)]">{title}</legend>
      <label className="mt-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor={`celebration-${slot}-host-${night}`}>
        Host family
        <input
          id={`celebration-${slot}-host-${night}`}
          data-bot={`celebration-dining-${slot}-host-${night}`}
          className={fieldClass}
          type="text"
          maxLength={HOST_NAME_LIMIT}
          autoComplete="off"
          value={plan.host}
          placeholder="Host family"
          onChange={(event) => onChange({ host: event.target.value })}
        />
      </label>
      <label className="mt-3 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor={`celebration-${slot}-style-${night}`}>
        Meal style
        <select
          id={`celebration-${slot}-style-${night}`}
          data-bot={`celebration-dining-${slot}-style-${night}`}
          className={fieldClass}
          value={plan.style}
          onChange={(event) => onChange({ style: event.target.value })}
        >
          {CELEBRATION_MEAL_STYLES.map((style) => (
            <option key={style} value={style}>
              {CELEBRATION_MEAL_STYLE_LABEL[style]}
            </option>
          ))}
        </select>
      </label>
      <label className="mt-3 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor={`celebration-${slot}-note-${night}`}>
        Menu note
        <textarea
          id={`celebration-${slot}-note-${night}`}
          data-bot={`celebration-dining-${slot}-note-${night}`}
          className={fieldClass}
          maxLength={MENU_NOTE_LIMIT}
          rows={2}
          value={plan.note}
          onChange={(event) => onChange({ note: event.target.value })}
        />
      </label>
      <label className="mt-3 flex min-h-11 items-center gap-3 text-sm text-[var(--uml-ink)]" htmlFor={`celebration-${slot}-sunday-${night}`}>
        <input
          id={`celebration-${slot}-sunday-${night}`}
          data-bot={`celebration-dining-${slot}-sunday-${night}`}
          type="checkbox"
          className={FOCUS}
          checked={plan.sundayPrep}
          onChange={(event) => onChange({ sundayPrep: event.target.checked })}
        />
        Sunday prep
      </label>
    </fieldset>
  );
}
