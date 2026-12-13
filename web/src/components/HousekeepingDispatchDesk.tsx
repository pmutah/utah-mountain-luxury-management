/**
 * Owner desk for the cleaning-crew dispatch sheet.
 * Alpine Pine and Fresh Snow both come from `--uml-*` tokens.
 * A partner session passes `hideLindon` and never sees Lindon.
 */
import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Copy, Download } from 'lucide-react';
import type { Reservation } from '../lib/api';
import {
  HOUSEKEEPING_LOOKAHEADS,
  buildHousekeepingDispatch,
  housekeepingBrief,
  housekeepingCsv,
  urgencyLabel,
  visibleDispatchHouses,
  type DispatchHouseFilter,
  type HousekeepingLookahead,
} from '../lib/housekeeping-dispatch';

export type HousekeepingDispatchDeskProps = {
  reservations: Reservation[];
  hideLindon?: boolean;
  todayIso?: string;
};

const chipIdle = 'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn = 'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';

const PILL: Record<Exclude<DispatchHouseFilter, 'all'>, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

function downloadCsv(body: string) {
  const blob = new Blob([body], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'housekeeping-dispatch.csv';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function HousekeepingDispatchDesk({ reservations, hideLindon = false, todayIso }: HousekeepingDispatchDeskProps) {
  const [lookahead, setLookahead] = useState<HousekeepingLookahead>(30);
  const [house, setHouse] = useState<DispatchHouseFilter>('all');
  const [notice, setNotice] = useState('');
  const active: DispatchHouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleDispatchHouses(hideLindon);

  const dispatch = useMemo(
    () => buildHousekeepingDispatch(reservations, { todayIso, lookaheadDays: lookahead, hideLindon, house: active }),
    [reservations, todayIso, lookahead, hideLindon, active],
  );

  useEffect(() => {
    if (hideLindon && house === 'lindon') setHouse('all');
  }, [hideLindon, house]);

  const sameDay = dispatch.turns.filter((turn) => turn.urgency === 'same-day-turn');
  const priority = [...new Set(sameDay.map((turn) => turn.priorityLine))].join(' ');

  async function copyBrief() {
    const text = housekeepingBrief(dispatch);
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setNotice('Crew brief copied.');
    } catch {
      setNotice('Copy failed. Export the CSV instead.');
    }
  }

  function exportCsv() {
    downloadCsv(housekeepingCsv(dispatch));
    setNotice('CSV exported.');
  }

  return (
    <section
      data-bot="housekeeping-dispatch-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-lookahead={dispatch.lookaheadDays}
      data-same-day-count={sameDay.length}
      className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Housekeeping dispatch"
    >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Housekeeping</p>
          <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)]">Linen and turnaround dispatch</h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">
            Departures {dispatch.todayIso} through {dispatch.through}. The crew sheet names the house, the wing, the
            urgency, the next headcount, and the amenity checklist.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" data-bot="housekeeping-copy-brief" className={`${chipOn} inline-flex items-center gap-2`} onClick={() => void copyBrief()}>
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy crew brief
          </button>
          <button type="button" data-bot="housekeeping-export-csv" className={`${chipIdle} inline-flex items-center gap-2`} onClick={exportCsv}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </header>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Look-ahead">
        {HOUSEKEEPING_LOOKAHEADS.map((days) => (
          <button
            key={days}
            type="button"
            data-bot={`housekeeping-lookahead-${days}`}
            aria-pressed={lookahead === days}
            className={lookahead === days ? chipOn : chipIdle}
            onClick={() => setLookahead(days)}
          >
            {days}d
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="House">
        <button
          type="button"
          data-bot="housekeeping-house-all"
          aria-pressed={active === 'all'}
          className={active === 'all' ? chipOn : chipIdle}
          onClick={() => setHouse('all')}
        >
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`housekeeping-house-${id}`}
            aria-pressed={active === id}
            className={active === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {PILL[id]}
          </button>
        ))}
      </div>

      <div
        className={
          sameDay.length > 0
            ? 'mt-5 flex gap-3 rounded-2xl border border-[var(--uml-gold)] bg-[color-mix(in_srgb,var(--uml-gold)_12%,transparent)] px-4 py-3 text-sm'
            : 'mt-5 rounded-2xl border border-[var(--uml-line)] px-4 py-3 text-sm text-[var(--uml-muted)]'
        }
        data-bot="housekeeping-same-day-banner"
        data-count={sameDay.length}
        role={sameDay.length > 0 ? 'alert' : 'status'}
      >
        {sameDay.length > 0 ? (
          <>
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--uml-gold)]" aria-hidden="true" />
            <p>
              {sameDay.length === 1 ? '1 same-day turn.' : `${sameDay.length} same-day turns.`} {priority}
            </p>
          </>
        ) : (
          <p>No same-day turns in this window.</p>
        )}
      </div>

      {notice ? (
        <p className="mt-3 text-sm text-[var(--uml-glacier)]" role="status" data-bot="housekeeping-notice">
          {notice}
        </p>
      ) : null}

      {dispatch.turns.length === 0 ? (
        <p className="mt-6 text-sm text-[var(--uml-muted)]" data-bot="housekeeping-empty">
          No departures in this window.
        </p>
      ) : (
        <div className="mt-6 space-y-3" data-bot="housekeeping-turn-list" data-count={dispatch.turns.length}>
          {dispatch.turns.map((turn) => (
            <article
              key={turn.id}
              data-bot="housekeeping-turn"
              data-house={turn.house}
              data-scope={turn.scope}
              data-urgency={turn.urgency}
              data-checkout={turn.checkout}
              data-open-nights={turn.openNights === null ? '' : String(turn.openNights)}
              className="rounded-2xl border border-[var(--uml-line)] p-4"
            >
              <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">{urgencyLabel(turn.urgency)}</p>
              <h3 className="mt-1 font-display text-2xl text-[var(--uml-ink)]">
                {turn.houseLabel}
                <span className="text-[var(--uml-muted)]"> · {turn.scopeLabel}</span>
              </h3>
              <p className="mt-2 text-sm text-[var(--uml-ink)]">Checkout {turn.checkout}</p>
              <p className="mt-1 text-sm text-[var(--uml-muted)]">{turn.priorityLine}</p>
              <p className="mt-1 text-sm text-[var(--uml-ink)]">
                {turn.nextCheckIn
                  ? `Next stay ${turn.nextCheckIn}. ${turn.nextHeadcount === null ? 'Headcount not on the booking.' : `Headcount ${turn.nextHeadcount}.`}`
                  : 'No next confirmed stay.'}
              </p>
              <ul className="mt-3 space-y-1 text-sm text-[var(--uml-ink)]">
                {turn.checklist.map((item) => (
                  <li key={item.id} data-bot={`housekeeping-check-${item.id}`}>
                    {item.label}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
