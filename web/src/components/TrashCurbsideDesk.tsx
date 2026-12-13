/**
 * Side 1 owner desk for trash, recycling, wildlife-safe bins, and overflow haul-out.
 *
 * Alpine Pine is the dark theme on :root. Fresh Snow is the light theme on
 * html[data-theme="snow"]. Both read the same --uml-* tokens.
 * A session with hideLindon never lists Lindon. Saving in that mode leaves
 * Lindon schedules and haul-out rows already in Storage on disk.
 */
import * as React from 'react';
import type { Reservation } from '../lib/api';
import { denverToday, isRealDay } from '../lib/market/dates';
import {
  HAUL_LABEL,
  HOUSE_LABEL,
  HOUSE_PILL,
  PICKUP_UNCONFIGURED_LINE,
  RECYCLING_CADENCES,
  RECYCLING_LABEL,
  WEEKDAY_LABEL,
  WEEKDAYS,
  buildGuestTrashCard,
  checkoutLoad,
  checkoutLoadLine,
  curbsideWeek,
  defaultSchedule,
  emptyTrashState,
  exportTrashLogCsv,
  houseAreaLine,
  loadTrashState,
  logHaul,
  projectTrashState,
  publishedSleeps,
  saveTrashState,
  trashDeskLead,
  updateSchedule,
  visibleTrashHouses,
  type CurbsideBar,
  type HaulKind,
  type SchedulePatch,
  type TrashHouseId,
  type TrashState,
} from '../lib/trash-curbside';

export type TrashCurbsideDeskProps = {
  reservations?: Reservation[];
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="trash-curbside-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="trash-curbside-desk"] button,
[data-bot="trash-curbside-desk"] select,
[data-bot="trash-curbside-desk"] input,
[data-bot="trash-curbside-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
[data-bot="trash-curbside-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="trash-curbside-desk"] *,
  [data-bot="trash-curbside-desk"] *::before,
  [data-bot="trash-curbside-desk"] *::after {
    transition: none !important;
    animation: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const LOG_BUTTONS: { kind: HaulKind; label: string; bot: string }[] = [
  { kind: 'curbside_set_out', label: 'Bins Set Out Today', bot: 'trash-log-set-out' },
  { kind: 'bins_pulled_back', label: 'Bins Pulled Back', bot: 'trash-log-pulled-back' },
  { kind: 'overflow_extra_run', label: 'Overflow Run', bot: 'trash-log-overflow' },
  { kind: 'wildlife_latch_check', label: 'Latch Checked', bot: 'trash-log-latch' },
];

const CHART_W = 640;
const CHART_H = 220;
const PAD_X = 28;
const PAD_TOP = 36;
const PAD_BOTTOM = 36;

function readInitial(hideLindon: boolean): TrashState {
  if (typeof window === 'undefined') return projectTrashState(emptyTrashState(), { hideLindon });
  return loadTrashState(window.localStorage, { hideLindon });
}

function WeekChart({ title, bars }: { title: string; bars: readonly CurbsideBar[] }) {
  const max = Math.max(1, ...bars.map((bar) => Math.max(bar.checkouts, bar.overflow)));
  const plotW = CHART_W - PAD_X * 2;
  const plotH = CHART_H - PAD_TOP - PAD_BOTTOM;
  const groupW = plotW / Math.max(1, bars.length);
  const barW = Math.min(18, groupW * 0.28);
  const baseline = PAD_TOP + plotH;

  return (
    <svg
      viewBox={`0 0 ${CHART_W} ${CHART_H}`}
      className="mt-4 w-full"
      role="img"
      aria-label={title}
      data-bot="trash-curbside-chart"
    >
      <title>{title}</title>
      <rect x={PAD_X} y={10} width={10} height={10} rx={2} fill="var(--uml-gold)" />
      <text x={PAD_X + 16} y={19} fontSize="11" fill="var(--uml-muted)">
        Checkouts
      </text>
      <rect x={PAD_X + 110} y={10} width={10} height={10} rx={2} fill="var(--uml-glacier)" />
      <text x={PAD_X + 126} y={19} fontSize="11" fill="var(--uml-muted)">
        Overflow or pickup
      </text>
      <line x1={PAD_X} y1={baseline} x2={CHART_W - PAD_X} y2={baseline} stroke="var(--uml-line)" />
      {bars.map((bar, index) => {
        const groupX = PAD_X + index * groupW;
        const checkoutH = (bar.checkouts / max) * plotH;
        const overflowH = (bar.overflow / max) * plotH;
        const goldX = groupX + groupW / 2 - barW - 2;
        const glacierX = groupX + groupW / 2 + 2;
        return (
          <g
            key={bar.iso}
            data-iso={bar.iso}
            data-checkouts={bar.checkouts}
            data-overflow={bar.overflow}
            data-pickup={bar.pickup ? 'yes' : 'no'}
            data-recycling={bar.recycling ? 'yes' : 'no'}
          >
            <rect x={goldX} y={baseline - checkoutH} width={barW} height={checkoutH} rx={3} fill="var(--uml-gold)">
              <title>{`${bar.short}: ${bar.checkouts} checkouts`}</title>
            </rect>
            <rect
              x={glacierX}
              y={baseline - Math.max(overflowH, bar.pickup ? 6 : 0)}
              width={barW}
              height={Math.max(overflowH, bar.pickup ? 6 : 0)}
              rx={3}
              fill="var(--uml-glacier)"
            >
              <title>{`${bar.short}: ${bar.overflow} overflow watches${bar.pickup ? ', pickup weekday' : ''}`}</title>
            </rect>
            <text x={groupX + groupW / 2} y={CHART_H - 14} textAnchor="middle" fontSize="11" fill="var(--uml-muted)">
              {bar.short}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function TrashCurbsideDesk({ reservations, hideLindon = false, todayIso }: TrashCurbsideDeskProps) {
  const today = todayIso && isRealDay(todayIso) ? todayIso : denverToday();
  const houses = visibleTrashHouses(hideLindon);
  const [state, setState] = React.useState<TrashState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<TrashHouseId>('river');
  const [notice, setNotice] = React.useState('');
  const [logNote, setLogNote] = React.useState('');
  const hideRef = React.useRef(hideLindon);
  const cardRef = React.useRef<HTMLTextAreaElement | null>(null);
  const selected = state.schedules.find((row) => row.house === house) ?? defaultSchedule(house);
  const report = React.useMemo(
    () => checkoutLoad(state, reservations ?? [], { hideLindon, todayIso: today }),
    [state, reservations, hideLindon, today],
  );
  const bars = React.useMemo(
    () => curbsideWeek({ state, reservations, house, todayIso: today, hideLindon }),
    [state, reservations, house, today, hideLindon],
  );
  const card = React.useMemo(() => buildGuestTrashCard(house, selected, { hideLindon }), [house, selected, hideLindon]);
  const checkoutTotal = report.counts.reduce((sum, row) => sum + row.checkouts, 0);
  const overflowTotal = report.counts.reduce((sum, row) => sum + row.overflow, 0);
  const unsetTotal = state.schedules.filter((row) => houses.includes(row.house) && row.pickupDay == null).length;
  const chartTitle = `7-Day Curbside & Checkout Load Chart for ${HOUSE_LABEL[house]}`;
  const recent = state.log.filter((row) => row.house === house).slice(-8).reverse();

  React.useEffect(() => {
    if (hideLindon && house === 'lindon') setHouse('river');
  }, [hideLindon, house]);

  React.useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    setState(readInitial(hideLindon));
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    saveTrashState(window.localStorage, state, { hideLindon });
  }, [state, hideLindon]);

  function commit(patch: SchedulePatch) {
    const result = updateSchedule(state, house, patch, { hideLindon });
    if (!result.ok) {
      setNotice(result.reason === 'hidden' ? 'That house is not on this desk.' : 'That schedule value was not saved.');
      return;
    }
    setState(result.state);
  }

  function onBin(field: 'trashBinCount' | 'recyclingBinCount', raw: string) {
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 10) return;
    if (String(parsed) !== raw) return;
    commit({ [field]: parsed });
  }

  function stamp(kind: HaulKind, label: string) {
    const result = logHaul(state, { house, kind, dateIso: today, note: logNote }, { hideLindon });
    if (!result.ok) {
      setNotice(result.reason === 'hidden' ? 'That house is not on this desk.' : 'That haul-out could not be logged.');
      return;
    }
    setState(result.state);
    setLogNote('');
    setNotice(`Logged ${label.toLowerCase()} for ${HOUSE_PILL[house]}.`);
  }

  async function copyCard() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(card);
      setNotice('Copied the guest trash and recycling card.');
    } catch {
      const node = cardRef.current;
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The card is selected in the box.');
    }
  }

  function downloadCsv() {
    const body = exportTrashLogCsv(state, { hideLindon });
    const blob = new Blob([body], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'uml-trash-haul-out.csv';
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice('Downloaded the haul-out CSV.');
  }

  return (
    <section
      data-bot="trash-curbside-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-themes="alpine-pine fresh-snow"
      className="rounded-3xl p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Trash, recycling, and haul-out desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner operations</p>
        <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)] sm:text-4xl">Trash and haul-out</h2>
        <p className="mt-2 max-w-3xl text-sm text-[var(--uml-muted)]">{trashDeskLead(hideLindon)}</p>
      </header>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <article data-bot="trash-kpi-checkouts" data-count={checkoutTotal} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-4 py-3">
          <p className="font-display text-3xl text-[var(--uml-ink)]">{checkoutTotal}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Checkouts in 14 days</p>
        </article>
        <article data-bot="trash-kpi-overflow" data-count={overflowTotal} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-4 py-3">
          <p className={`font-display text-3xl ${overflowTotal > 0 ? 'text-[var(--uml-gold)]' : 'text-[var(--uml-muted)]'}`}>{overflowTotal}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overflow watches</p>
        </article>
        <article data-bot="trash-kpi-unset" data-count={unsetTotal} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-4 py-3">
          <p className={`font-display text-3xl ${unsetTotal > 0 ? 'text-[var(--uml-gold)]' : 'text-[var(--uml-glacier)]'}`}>{unsetTotal}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Pickup day not set</p>
        </article>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {houses.map((houseId) => {
          const schedule = state.schedules.find((row) => row.house === houseId) ?? defaultSchedule(houseId);
          const counts = report.counts.find((row) => row.house === houseId);
          const selectedCard = houseId === house;
          return (
            <button
              key={houseId}
              type="button"
              data-bot={`trash-house-${houseId}`}
              data-checkouts={counts?.checkouts ?? 0}
              data-overflow={counts?.overflow ?? 0}
              data-pickup={schedule.pickupDay ?? ''}
              data-unconfigured={schedule.pickupDay ? 'no' : 'yes'}
              aria-pressed={selectedCard}
              onClick={() => setHouse(houseId)}
              className={`rounded-2xl border px-4 py-3 text-left ${selectedCard ? 'border-[var(--uml-gold)] bg-[var(--uml-card)]' : 'border-[var(--uml-line)] bg-[var(--uml-card)]'}`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="font-display text-xl text-[var(--uml-ink)]">{HOUSE_LABEL[houseId]}</span>
                <span className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{HOUSE_PILL[houseId]}</span>
              </span>
              <span className="mt-1 block text-sm text-[var(--uml-muted)]">Sleeps {publishedSleeps(houseId)}</span>
              <span className="mt-2 block text-sm text-[var(--uml-ink)]">{houseAreaLine(houseId)}</span>
              <span className="mt-2 block text-sm text-[var(--uml-ink)]">
                {schedule.pickupDay ? WEEKDAY_LABEL[schedule.pickupDay] : 'Pickup day not set'}
                {' · '}
                {RECYCLING_LABEL[schedule.recyclingCadence]}
              </span>
              <span className="mt-1 block text-sm text-[var(--uml-muted)]">
                {schedule.trashBinCount === 0 && schedule.recyclingBinCount === 0
                  ? 'Bin counts not entered'
                  : `Trash ${schedule.trashBinCount} · Recycling ${schedule.recyclingBinCount}`}
              </span>
              <span className="mt-2 flex flex-wrap items-center gap-2">
                {schedule.wildlifeLatchRequired ? (
                  <span data-bot={`trash-latch-${houseId}`} className="rounded-full border border-[var(--uml-glacier)] px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[var(--uml-glacier)]">
                    Wildlife latch
                  </span>
                ) : null}
                <span className="text-xs text-[var(--uml-muted)]">{counts?.checkouts ?? 0} checkouts in 14 days</span>
              </span>
            </button>
          );
        })}
      </div>

      <section className="mt-6 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4" aria-label={chartTitle}>
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">7-Day Curbside & Checkout Load Chart</h3>
        <p className="mt-1 text-sm text-[var(--uml-muted)]">
          Gold bars count confirmed checkouts. Glacier marks overflow watches and the pickup weekday once it is on file.
        </p>
        <WeekChart title={chartTitle} bars={bars} />
      </section>

      <section className="mt-6" aria-label="Overflow haul watches">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Overflow haul watch</h3>
        {report.overflow.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="trash-overflow-empty">
            No overflow haul watch in the next 14 days.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {report.overflow.map((row) => (
              <li
                key={`${row.stayId}:${row.checkOut}`}
                data-bot="trash-overflow-alert"
                data-stay={row.stayId}
                data-house={row.house}
                className="rounded-xl border border-[var(--uml-gold)] px-3 py-2 text-sm text-[var(--uml-ink)]"
              >
                {checkoutLoadLine(row)}
              </li>
            ))}
          </ul>
        )}
      </section>

      <fieldset className="mt-6 rounded-2xl border border-[var(--uml-line)] p-4">
        <legend className="px-2 font-display text-2xl text-[var(--uml-ink)]">Schedule for {HOUSE_LABEL[house]}</legend>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm text-[var(--uml-muted)]" htmlFor="trash-pickup-day">
            Pickup weekday
            <select
              id="trash-pickup-day"
              data-bot="trash-pickup-day"
              className="mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)]"
              value={selected.pickupDay ?? ''}
              onChange={(event) => {
                const value = event.target.value;
                if (value === '') {
                  commit({ pickupDay: null });
                  return;
                }
                const day = WEEKDAYS.find((item) => item === value);
                if (!day) return;
                commit({ pickupDay: day });
              }}
            >
              <option value="">Not set</option>
              {WEEKDAYS.map((day) => (
                <option key={day} value={day}>
                  {WEEKDAY_LABEL[day]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm text-[var(--uml-muted)]" htmlFor="trash-recycling-cadence">
            Recycling cadence
            <select
              id="trash-recycling-cadence"
              data-bot="trash-recycling-cadence"
              className="mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)]"
              value={selected.recyclingCadence}
              onChange={(event) => {
                const cadence = RECYCLING_CADENCES.find((item) => item === event.target.value);
                if (!cadence) return;
                commit({ recyclingCadence: cadence });
              }}
            >
              {RECYCLING_CADENCES.map((cadence) => (
                <option key={cadence} value={cadence}>
                  {RECYCLING_LABEL[cadence]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm text-[var(--uml-muted)]" htmlFor="trash-bin-count">
            Trash bins
            <input
              id="trash-bin-count"
              data-bot="trash-bin-count"
              className="mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)]"
              inputMode="numeric"
              min={0}
              max={10}
              step={1}
              value={selected.trashBinCount}
              onChange={(event) => onBin('trashBinCount', event.target.value)}
            />
          </label>
          <label className="block text-sm text-[var(--uml-muted)]" htmlFor="trash-recycling-bin-count">
            Recycling bins
            <input
              id="trash-recycling-bin-count"
              data-bot="trash-recycling-bin-count"
              className="mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)]"
              inputMode="numeric"
              min={0}
              max={10}
              step={1}
              value={selected.recyclingBinCount}
              onChange={(event) => onBin('recyclingBinCount', event.target.value)}
            />
          </label>
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm text-[var(--uml-ink)]" htmlFor="trash-wildlife-latch">
          <input
            id="trash-wildlife-latch"
            data-bot="trash-wildlife-latch"
            type="checkbox"
            checked={selected.wildlifeLatchRequired}
            onChange={(event) => commit({ wildlifeLatchRequired: event.target.checked })}
          />
          Wildlife latch required
        </label>
        <label className="mt-4 block text-sm text-[var(--uml-muted)]" htmlFor="trash-placement-note">
          Set-out spot
          <textarea
            id="trash-placement-note"
            data-bot="trash-placement-note"
            className="mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)]"
            rows={2}
            autoComplete="off"
            value={selected.placementNote}
            onChange={(event) => commit({ placementNote: event.target.value })}
          />
        </label>
        <label className="mt-4 block text-sm text-[var(--uml-muted)]" htmlFor="trash-winter-note">
          Winter berm note
          <textarea
            id="trash-winter-note"
            data-bot="trash-winter-note"
            className="mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)]"
            rows={2}
            autoComplete="off"
            value={selected.winterBermNote}
            onChange={(event) => commit({ winterBermNote: event.target.value })}
          />
        </label>
      </fieldset>

      <section className="mt-6" aria-label="Haul-out log">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Haul-out log</h3>
        <label className="mt-3 block text-sm text-[var(--uml-muted)]" htmlFor="trash-log-note">
          Note for the next log
          <input
            id="trash-log-note"
            data-bot="trash-log-note"
            className="mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)]"
            autoComplete="off"
            value={logNote}
            onChange={(event) => setLogNote(event.target.value)}
          />
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          {LOG_BUTTONS.map((button) => (
            <button
              key={button.kind}
              type="button"
              data-bot={button.bot}
              className="rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-ink)]"
              onClick={() => stamp(button.kind, button.label)}
            >
              {button.label}
            </button>
          ))}
        </div>
        {recent.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--uml-muted)]">No haul-out rows yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {recent.map((row) => (
              <li key={row.id} data-bot="trash-log-row" className="rounded-xl border border-[var(--uml-line)] px-3 py-2 text-sm text-[var(--uml-ink)]">
                <span className="text-[var(--uml-muted)]">{row.dateIso}</span>
                {' · '}
                {HAUL_LABEL[row.kind]}
                {row.note ? ` · ${row.note}` : ''}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6" aria-label="Guest trash and recycling card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl text-[var(--uml-ink)]">Guest trash and recycling card</h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-bot="trash-copy-guest-card"
              className="rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]"
              onClick={() => void copyCard()}
            >
              Copy guest card
            </button>
            <button
              type="button"
              data-bot="trash-download-csv"
              className="rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-ink)]"
              onClick={downloadCsv}
            >
              Download haul-out CSV
            </button>
          </div>
        </div>
        <p className="mt-2 text-sm text-[var(--uml-muted)]">
          {selected.pickupDay ? `Pickup weekday on file: ${WEEKDAY_LABEL[selected.pickupDay]}.` : `${PICKUP_UNCONFIGURED_LINE}.`}
        </p>
        <textarea
          ref={cardRef}
          data-bot="trash-guest-card"
          readOnly
          rows={8}
          className="mt-3 w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)]"
          value={card}
        />
      </section>

      <p className="mt-4 min-h-5 text-sm text-[var(--uml-muted)]" role="status" aria-live="polite">
        {notice}
      </p>
    </section>
  );
}
