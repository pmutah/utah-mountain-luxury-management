import * as React from 'react';
import { Copy } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  CAPTAIN_LIMIT,
  NOTE_LIMIT,
  TITLE_LIMIT,
  TRADITION_COPY_LABEL,
  TRADITION_DAY_NUMBERS,
  TRADITION_HOUSES,
  TRADITION_OCCASION_LABEL,
  TRADITION_OCCASIONS,
  TRADITION_RETURN_LINE,
  TRADITION_WINDOW_LABEL,
  TRADITION_WINDOWS,
  addCustomTradition,
  createTraditionBoard,
  formatQuietHoursClock,
  formatTraditionRun,
  isTraditionHouse,
  loadTraditionBoard,
  moveTradition,
  removeCustomTradition,
  resetToStarterTraditions,
  saveTraditionBoard,
  setTraditionCaptain,
  setTraditionDay,
  setTraditionNote,
  setTraditionOccasion,
  setTraditionTitle,
  setTraditionWindow,
  sortTraditions,
  toggleTraditionEnabled,
  toggleTraditionStatus,
  traditionContext,
  traditionDayLabel,
  traditionHouseLabel,
  traditionLede,
  traditionPlaces,
} from '../lib/tradition-keeper';
import type {
  TraditionBoard,
  TraditionHouse,
  TraditionMoment,
  TraditionWindow,
} from '../lib/tradition-keeper';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const STUDIO_CSS = `
[data-bot="tradition-keeper-studio"] {
  color: var(--uml-ink);
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 16%, transparent), transparent 180px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="tradition-keeper-studio"] .tradition-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="tradition-keeper-studio"] :is(button, input, select, textarea):focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="tradition-keeper-studio"] button,
  [data-bot="tradition-keeper-studio"] input,
  [data-bot="tradition-keeper-studio"] select,
  [data-bot="tradition-keeper-studio"] textarea {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="tradition-keeper-studio"] *,
  [data-bot="tradition-keeper-studio"] *::before,
  [data-bot="tradition-keeper-studio"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';

const fieldClass = `mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`;

export type TraditionKeeperStudioProps = {
  house?: HouseId | 'together';
};

type Draft = {
  title: string;
  day: string;
  window: TraditionWindow;
  captain: string;
  note: string;
  place: HouseId;
};

const EMPTY_DRAFT: Draft = {
  title: '',
  day: '1',
  window: 'afternoon',
  captain: '',
  note: '',
  place: 'river',
};

function chipClass(on: boolean): string {
  if (on) {
    return `rounded-full bg-[var(--uml-gold)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--uml-gold-ink)] ${FOCUS}`;
  }
  return `rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)] ${FOCUS}`;
}

export function TraditionKeeperStudio({ house }: TraditionKeeperStudioProps) {
  const controlled = isTraditionHouse(house);
  const [picked, setPicked] = React.useState<TraditionHouse>(isTraditionHouse(house) ? house : 'river');
  const active: TraditionHouse = isTraditionHouse(house) ? house : picked;
  const [board, setBoard] = React.useState<TraditionBoard>(() => createTraditionBoard({ house: active }));
  const [readyHouse, setReadyHouse] = React.useState<TraditionHouse | null>(null);
  const [notice, setNotice] = React.useState('');
  const [draft, setDraft] = React.useState<Draft>(EMPTY_DRAFT);
  const runRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    setBoard(loadTraditionBoard(window.localStorage, active));
    setReadyHouse(active);
  }, [active]);

  React.useEffect(() => {
    if (readyHouse !== active || board.house !== active) return;
    saveTraditionBoard(window.localStorage, board);
  }, [active, board, readyHouse]);

  const shown = board.house === active ? board : createTraditionBoard({ house: active });
  const context = traditionContext(shown.house);
  const run = formatTraditionRun(shown);
  const clock = formatQuietHoursClock(context.quietHours);
  const sorted = sortTraditions(shown.moments);
  const days = TRADITION_DAY_NUMBERS.filter((day) => sorted.some((moment) => moment.day === day));

  function commit(next: TraditionBoard) {
    setBoard(next);
    setNotice('');
  }

  function chooseHouse(next: TraditionHouse) {
    if (controlled) return;
    setPicked(next);
    setNotice('');
  }

  async function copyRun() {
    const node = runRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(run);
      setNotice('Copied the group tradition run-of-show.');
    } catch {
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The run-of-show is selected in the box.');
    }
  }

  function resetBoard() {
    setBoard(resetToStarterTraditions(shown));
    setDraft(EMPTY_DRAFT);
    setNotice('Starter traditions restored.');
  }

  function addTradition() {
    const next = addCustomTradition(shown, {
      title: draft.title,
      day: draft.day,
      window: draft.window,
      captain: draft.captain,
      note: draft.note,
      place: draft.place,
    });
    if (next === shown) {
      setNotice('Add a tradition title the group can read.');
      return;
    }
    setBoard(next);
    setDraft(EMPTY_DRAFT);
    setNotice('Tradition added.');
  }

  return (
    <section
      data-bot="tradition-keeper-studio"
      data-themes="alpine-pine fresh-snow"
      data-house={shown.house}
      data-controlled={controlled ? 'yes' : 'no'}
      data-occasion={shown.occasion}
      data-sleeps={context.sleeps}
      className="rounded-[28px] p-5 text-[var(--uml-ink)] sm:p-7"
      aria-labelledby="tradition-keeper-title"
    >
      <style>{STUDIO_CSS}</style>
      <p className="uml-kicker">Tradition keeper</p>
      <h2 id="tradition-keeper-title" className="mt-2 font-display text-4xl text-[var(--uml-ink)]">
        Family reunion run-of-show
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
        Set the portraits, toasts, tournaments, and quiet closes for the stay. Each card keeps a day, a time of day,
        and a family captain or photographer. The copy uses the rooms and grounds this house publishes.
      </p>
      <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="tradition-keeper-house">
        {context.label}
      </p>
      <p className="uml-num mt-1 text-sm text-[var(--uml-gold)]" data-bot="tradition-keeper-sleeps">
        Sleeps {context.sleeps}
      </p>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="tradition-keeper-lede">
        {traditionLede(shown.house)}
      </p>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="tradition-keeper-clocks">
        {context.quietHours} {clock ? `Quiet-hours clock: ${clock}.` : ''} Check-in {context.checkIn}. Check-out{' '}
        {context.checkOut}.
      </p>

      {controlled ? null : (
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
          {TRADITION_HOUSES.map((id) => (
            <button
              key={id}
              type="button"
              data-bot={'tradition-keeper-house-' + id}
              aria-pressed={active === id}
              onClick={() => chooseHouse(id)}
              className={chipClass(active === id)}
            >
              {traditionHouseLabel(id)}
            </button>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Occasion">
        {TRADITION_OCCASIONS.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={'tradition-keeper-occasion-' + id}
            aria-pressed={shown.occasion === id}
            onClick={() => commit(setTraditionOccasion(shown, id))}
            className={chipClass(shown.occasion === id)}
          >
            {TRADITION_OCCASION_LABEL[id]}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-[var(--uml-muted)]">
        Switching the occasion moves signature traditions onto that week and keeps captains.
      </p>

      <div className="mt-6 grid gap-4">
        {days.map((day) => (
          <section key={day} className="tradition-well rounded-3xl p-4" data-bot={'tradition-keeper-day-group-' + day}>
            <h3 className="font-display text-2xl text-[var(--uml-ink)]">{traditionDayLabel(day)}</h3>
            <div className="mt-3 grid gap-3">
              {sorted
                .filter((moment) => moment.day === day)
                .map((moment) => (
                  <MomentCard key={moment.id} board={shown} moment={moment} onCommit={commit} />
                ))}
            </div>
          </section>
        ))}
      </div>

      <form
        className="tradition-well mt-6 rounded-3xl p-4"
        data-bot="tradition-keeper-custom"
        onSubmit={(event) => {
          event.preventDefault();
          addTradition();
        }}
      >
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Add a family tradition</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="tradition-keeper-title-input">
            Title
            <input
              id="tradition-keeper-title-input"
              data-bot="tradition-keeper-custom-title"
              className={fieldClass}
              type="text"
              maxLength={TITLE_LIMIT}
              autoComplete="off"
              value={draft.title}
              placeholder="Family tradition"
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            />
          </label>
          <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="tradition-keeper-captain-input">
            Family captain / photographer
            <input
              id="tradition-keeper-captain-input"
              data-bot="tradition-keeper-custom-captain"
              className={fieldClass}
              type="text"
              maxLength={CAPTAIN_LIMIT}
              autoComplete="off"
              value={draft.captain}
              placeholder="Family captain / photographer"
              onChange={(event) => setDraft({ ...draft, captain: event.target.value })}
            />
          </label>
          <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="tradition-keeper-day-input">
            Stay day
            <select
              id="tradition-keeper-day-input"
              data-bot="tradition-keeper-custom-day"
              className={fieldClass}
              value={draft.day}
              onChange={(event) => setDraft({ ...draft, day: event.target.value })}
            >
              {TRADITION_DAY_NUMBERS.map((day) => (
                <option key={day} value={day}>
                  {traditionDayLabel(day)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="tradition-keeper-window-input">
            Time of day
            <select
              id="tradition-keeper-window-input"
              data-bot="tradition-keeper-custom-window"
              className={fieldClass}
              value={draft.window}
              onChange={(event) => setDraft({ ...draft, window: event.target.value as TraditionWindow })}
            >
              {TRADITION_WINDOWS.map((windowId) => (
                <option key={windowId} value={windowId}>
                  {TRADITION_WINDOW_LABEL[windowId]}
                </option>
              ))}
            </select>
          </label>
          {traditionPlaces(shown.house).length > 1 ? (
            <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="tradition-keeper-place-input">
              House
              <select
                id="tradition-keeper-place-input"
                data-bot="tradition-keeper-custom-place"
                className={fieldClass}
                value={draft.place}
                onChange={(event) => setDraft({ ...draft, place: event.target.value as HouseId })}
              >
                {traditionPlaces(shown.house).map((place) => (
                  <option key={place} value={place}>
                    {traditionHouseLabel(place)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
        <label className="mt-3 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="tradition-keeper-note-input">
          Note
          <textarea
            id="tradition-keeper-note-input"
            data-bot="tradition-keeper-custom-note"
            className={fieldClass}
            rows={3}
            maxLength={NOTE_LIMIT}
            value={draft.note}
            placeholder="A short note for the group"
            onChange={(event) => setDraft({ ...draft, note: event.target.value })}
          />
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="submit"
            data-bot="tradition-keeper-add"
            className={`rounded-full bg-[var(--uml-gold)] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] ${FOCUS}`}
          >
            Add family tradition
          </button>
          <button
            type="button"
            data-bot="tradition-keeper-reset"
            onClick={resetBoard}
            className={`rounded-full border border-[var(--uml-line)] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-ink)] ${FOCUS}`}
          >
            Reset to starter traditions
          </button>
        </div>
      </form>

      <div className="mt-6">
        <button
          type="button"
          data-bot="tradition-keeper-copy"
          onClick={() => void copyRun()}
          className={`inline-flex items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] ${FOCUS}`}
        >
          <Copy className="h-4 w-4" aria-hidden />
          {TRADITION_COPY_LABEL}
        </button>
        <textarea
          ref={runRef}
          readOnly
          rows={14}
          data-bot="tradition-keeper-run"
          aria-label="Group tradition run-of-show"
          className={`mt-3 min-h-48 w-full rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 text-sm leading-relaxed text-[var(--uml-ink)] ${FOCUS}`}
          value={run}
        />
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="tradition-keeper-return">
          {TRADITION_RETURN_LINE}
        </p>
        <p className="mt-2 text-sm text-[var(--uml-ink)]" role="status" aria-live="polite" data-bot="tradition-keeper-notice">
          {notice}
        </p>
      </div>
    </section>
  );
}

function MomentCard({
  board,
  moment,
  onCommit,
}: {
  board: TraditionBoard;
  moment: TraditionMoment;
  onCommit: (next: TraditionBoard) => void;
}) {
  const held = moment.enabled ? '' : ' opacity-60';
  return (
    <article
      className={'rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4' + held}
      data-bot={'tradition-keeper-moment-' + moment.id}
      data-signature={moment.signatureKey ?? 'custom'}
      data-day={moment.day}
      data-window={moment.window}
      data-status={moment.status}
      data-enabled={moment.enabled ? 'yes' : 'no'}
      data-source={moment.source}
      data-place={moment.place}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h4 className="font-display text-xl text-[var(--uml-ink)]">{moment.title}</h4>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold)]">
          {traditionHouseLabel(moment.place)}
        </p>
      </div>
      {moment.source === 'custom' ? (
        <label className="mt-3 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor={'tradition-title-' + moment.id}>
          Title
          <input
            id={'tradition-title-' + moment.id}
            data-bot={'tradition-keeper-title-' + moment.id}
            className={fieldClass}
            type="text"
            maxLength={TITLE_LIMIT}
            autoComplete="off"
            value={moment.title}
            onChange={(event) => onCommit(setTraditionTitle(board, moment.id, event.target.value))}
          />
        </label>
      ) : (
        <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot={'tradition-keeper-note-' + moment.id}>
          {moment.note}
        </p>
      )}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor={'tradition-day-' + moment.id}>
          Stay day
          <select
            id={'tradition-day-' + moment.id}
            data-bot={'tradition-keeper-day-' + moment.id}
            className={fieldClass}
            value={moment.day}
            onChange={(event) => onCommit(setTraditionDay(board, moment.id, Number(event.target.value)))}
          >
            {TRADITION_DAY_NUMBERS.map((day) => (
              <option key={day} value={day}>
                {traditionDayLabel(day)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor={'tradition-window-' + moment.id}>
          Time of day
          <select
            id={'tradition-window-' + moment.id}
            data-bot={'tradition-keeper-window-' + moment.id}
            className={fieldClass}
            value={moment.window}
            onChange={(event) => onCommit(setTraditionWindow(board, moment.id, event.target.value))}
          >
            {TRADITION_WINDOWS.map((windowId) => (
              <option key={windowId} value={windowId}>
                {TRADITION_WINDOW_LABEL[windowId]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="mt-3 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor={'tradition-captain-' + moment.id}>
        Family captain / photographer
        <input
          id={'tradition-captain-' + moment.id}
          data-bot={'tradition-keeper-captain-' + moment.id}
          className={fieldClass}
          type="text"
          maxLength={CAPTAIN_LIMIT}
          autoComplete="off"
          value={moment.captain}
          placeholder="Family captain / photographer"
          onChange={(event) => onCommit(setTraditionCaptain(board, moment.id, event.target.value))}
        />
      </label>
      {moment.source === 'custom' ? (
        <label className="mt-3 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor={'tradition-note-' + moment.id}>
          Note
          <textarea
            id={'tradition-note-' + moment.id}
            data-bot={'tradition-keeper-note-' + moment.id}
            className={fieldClass}
            rows={3}
            maxLength={NOTE_LIMIT}
            value={moment.note}
            onChange={(event) => onCommit(setTraditionNote(board, moment.id, event.target.value))}
          />
        </label>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot={'tradition-keeper-earlier-' + moment.id}
          onClick={() => onCommit(moveTradition(board, moment.id, 'earlier'))}
          className={`rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-[var(--uml-ink)] ${FOCUS}`}
        >
          Earlier
        </button>
        <button
          type="button"
          data-bot={'tradition-keeper-later-' + moment.id}
          onClick={() => onCommit(moveTradition(board, moment.id, 'later'))}
          className={`rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-[var(--uml-ink)] ${FOCUS}`}
        >
          Later
        </button>
        <button
          type="button"
          data-bot={'tradition-keeper-status-' + moment.id}
          aria-pressed={moment.status === 'done'}
          onClick={() => onCommit(toggleTraditionStatus(board, moment.id))}
          className={chipClass(moment.status === 'done')}
        >
          {moment.status === 'done' ? 'Done' : 'Planned'}
        </button>
        <button
          type="button"
          data-bot={'tradition-keeper-enabled-' + moment.id}
          aria-pressed={moment.enabled}
          onClick={() => onCommit(toggleTraditionEnabled(board, moment.id))}
          className={chipClass(moment.enabled)}
        >
          {moment.enabled ? 'On the run-of-show' : 'Held off'}
        </button>
        {moment.source === 'custom' ? (
          <button
            type="button"
            data-bot={'tradition-keeper-remove-' + moment.id}
            onClick={() => onCommit(removeCustomTradition(board, moment.id))}
            className={`rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-[var(--uml-ink)] ${FOCUS}`}
          >
            Remove
          </button>
        ) : null}
      </div>
    </article>
  );
}
