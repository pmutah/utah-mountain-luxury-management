/**
 * Side 1 owner desk for water-heater flushes, hose-bib winterization,
 * drain and moisture checks, and River House septic service.
 *
 * Septic checkpoints belong to Provo Canyon River House. Ranch and Lindon
 * stay on city sewer. A partner session passes hideLindon. Service dates
 * stay blank until someone logs them.
 */
import * as React from 'react';
import { ClipboardCopy, Download, Droplets, RotateCcw } from 'lucide-react';
import {
  HONESTY_NOTICE,
  HOUSE_LABEL,
  PLUMBING_STORAGE_KEY,
  deletePlumbingEntry,
  emptyPlumbingLog,
  exportPlumbingCsv,
  exportPlumbingJson,
  formatPlumbingSummaryText,
  listPlumbingHistory,
  listPlumbingSystems,
  loadPlumbingLog,
  plumbingDeskLead,
  plumbingKpis,
  plumbingRefusalMessage,
  recordPlumbingService,
  resetVisiblePlumbing,
  resolvePlumbingToday,
  savePlumbingLog,
  septicSpotlight,
  visiblePlumbingHouses,
  type PlumbingHistoryRow,
  type PlumbingHouseId,
  type PlumbingLog,
  type PlumbingQuery,
  type PlumbingStatus,
  type PlumbingSystemRow,
} from '../lib/plumbing-septic';

export type PlumbingSepticDeskProps = {
  hideLindon?: boolean;
  todayIso?: string;
};

type HouseFilter = 'all' | PlumbingHouseId;

const chipIdle =
  'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn =
  'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const field =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)] outline-none';

function readInitial(hideLindon: boolean): PlumbingLog {
  if (typeof window === 'undefined') return emptyPlumbingLog();
  try {
    return loadPlumbingLog(window.localStorage, { hideLindon });
  } catch {
    return emptyPlumbingLog();
  }
}

function download(filename: string, mime: string, body: string) {
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function statusClass(status: PlumbingStatus): string {
  if (status === 'overdue') return 'text-[var(--uml-danger)]';
  if (status === 'due_soon') return 'text-[var(--uml-gold)]';
  if (status === 'current') return 'text-[var(--uml-success)]';
  return 'text-[var(--uml-muted)]';
}

function sewerLine(row: PlumbingSystemRow): string {
  return row.sewer === 'septic' ? 'House sewer: septic' : 'House sewer: city';
}

export function PlumbingSepticDesk({ hideLindon = false, todayIso }: PlumbingSepticDeskProps) {
  const today = React.useMemo(() => resolvePlumbingToday(todayIso), [todayIso]);
  const [log, setLog] = React.useState<PlumbingLog>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [serviceIso, setServiceIso] = React.useState(today);
  const [note, setNote] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [armReset, setArmReset] = React.useState(false);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(true);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visiblePlumbingHouses(hideLindon);
  const query = React.useMemo<PlumbingQuery>(
    () => ({
      hideLindon,
      todayIso: today,
      house: activeHouse,
    }),
    [hideLindon, today, activeHouse],
  );
  const rows = React.useMemo(() => listPlumbingSystems(log, query), [log, query]);
  const history = React.useMemo(() => listPlumbingHistory(log, query), [log, query]);
  const kpis = React.useMemo(() => plumbingKpis(log, query), [log, query]);
  const active = rows.find((row) => row.id === activeId) ?? null;

  React.useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    skipSave.current = true;
    setLog(readInitial(hideLindon));
    setHouse('all');
    setActiveId(null);
    setNote('');
    setNotice('');
    setArmReset(false);
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    savePlumbingLog(window.localStorage, log, { hideLindon });
  }, [log, hideLindon]);

  function openLog(systemId: string) {
    setActiveId(systemId);
    setServiceIso(today);
    setNote('');
    setNotice('');
    setArmReset(false);
  }

  function onSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!active) return;
    const result = recordPlumbingService(
      log,
      { systemId: active.id, serviceIso, note },
      { hideLindon, todayIso: today },
    );
    if (!result.ok) {
      setNotice(plumbingRefusalMessage(result.reason));
      return;
    }
    setLog(result.log);
    setActiveId(null);
    setNote('');
    setArmReset(false);
    setNotice('Service logged.');
  }

  function onDelete(entry: PlumbingHistoryRow) {
    const result = deletePlumbingEntry(log, entry.id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(plumbingRefusalMessage(result.reason));
      return;
    }
    setLog(result.log);
    setArmReset(false);
    setNotice('Service entry removed.');
  }

  function onReset() {
    if (!armReset) {
      setArmReset(true);
      setNotice('Reset clears visible service history. Press Reset Visible again to confirm.');
      return;
    }
    if (typeof window === 'undefined') return;
    const next = resetVisiblePlumbing(window.localStorage, { hideLindon, todayIso: today });
    skipSave.current = true;
    setLog(next);
    setActiveId(null);
    setNote('');
    setArmReset(false);
    setNotice('Visible service history cleared.');
  }

  function onExportCsv() {
    download(`uml-plumbing-septic-${today}.csv`, 'text/csv;charset=utf-8', exportPlumbingCsv(log, query));
  }

  function onExportJson() {
    download(`uml-plumbing-septic-${today}.json`, 'application/json;charset=utf-8', exportPlumbingJson(log, query));
  }

  async function onCopy() {
    const text = formatPlumbingSummaryText(log, query);
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setNotice('Summary copied.');
    } catch {
      setNotice('Clipboard was blocked. Use Export CSV or Export JSON.');
    }
  }

  const cards = [
    ['plumbing-kpi-tracked', 'Systems Tracked', kpis.tracked],
    ['plumbing-kpi-current', 'Current', kpis.current],
    ['plumbing-kpi-due-soon', 'Due ≤30d', kpis.dueSoon],
    ['plumbing-kpi-overdue', 'Overdue', kpis.overdue],
    ['plumbing-kpi-unlogged', 'Unlogged', kpis.unlogged],
  ] as const;

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-6 text-[var(--uml-ink)] shadow-[var(--uml-shadow)] sm:p-8"
      data-bot="plumbing-septic-desk"
      data-storage-key={PLUMBING_STORAGE_KEY}
      data-today={today}
      data-empty={history.length === 0 ? 'yes' : 'no'}
      aria-label="Septic, plumbing, and water-heater service desk"
    >
      <style>{`
        [data-bot="plumbing-septic-desk"] :focus-visible {
          outline: 2px solid var(--uml-gold);
          outline-offset: 2px;
        }
      `}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <div className="mt-2 flex items-center gap-3">
          <Droplets aria-hidden="true" className="h-7 w-7 text-[var(--uml-glacier)]" />
          <h2 className="font-display text-4xl">Septic, plumbing, and water heaters</h2>
        </div>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">{plumbingDeskLead(hideLindon)}</p>
      </header>

      <p
        data-bot="plumbing-septic-spotlight"
        className="mt-4 rounded-2xl border border-[var(--uml-gold)] bg-[var(--uml-bg)] px-4 py-3 text-sm leading-6"
      >
        {septicSpotlight(hideLindon)}
      </p>
      <p data-bot="plumbing-honesty" className="mt-3 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">
        {HONESTY_NOTICE}
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-5" data-bot="plumbing-kpis" aria-label="Service status counts">
        {cards.map(([bot, label, count]) => (
          <div
            key={bot}
            data-bot={bot}
            data-count={count}
            className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
          >
            <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{label}</p>
            <p className="uml-num mt-1 text-3xl">{count}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2" role="group" aria-label="House filter">
        <button
          type="button"
          className={activeHouse === 'all' ? chipOn : chipIdle}
          aria-pressed={activeHouse === 'all'}
          data-bot="plumbing-house-all"
          onClick={() => {
            setHouse('all');
            setActiveId(null);
          }}
        >
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            className={activeHouse === id ? chipOn : chipIdle}
            aria-pressed={activeHouse === id}
            data-bot={`plumbing-house-${id}`}
            onClick={() => {
              setHouse(id);
              setActiveId(null);
            }}
          >
            {HOUSE_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={chipOn} data-bot="plumbing-copy-summary" onClick={() => void onCopy()}>
          <ClipboardCopy aria-hidden="true" className="mr-1 inline h-3.5 w-3.5" />
          Copy Summary
        </button>
        <button type="button" className={chipIdle} data-bot="plumbing-export-csv" onClick={onExportCsv}>
          <Download aria-hidden="true" className="mr-1 inline h-3.5 w-3.5" />
          Export CSV
        </button>
        <button type="button" className={chipIdle} data-bot="plumbing-export-json" onClick={onExportJson}>
          <Download aria-hidden="true" className="mr-1 inline h-3.5 w-3.5" />
          Export JSON
        </button>
        <button type="button" className={chipIdle} data-bot="plumbing-reset-visible" onClick={onReset}>
          <RotateCcw aria-hidden="true" className="mr-1 inline h-3.5 w-3.5" />
          Reset Visible
        </button>
      </div>

      {notice ? (
        <p role="status" className="mt-4 text-sm" data-bot="plumbing-notice">
          {notice}
        </p>
      ) : null}

      {active ? (
        <form
          className="mt-4 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
          data-bot="plumbing-log-form"
          onSubmit={onSave}
        >
          <p className="text-sm">
            Log service for {active.houseLabel}: {active.label}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Service date
              <input
                className={field}
                type="date"
                required
                max={today}
                value={serviceIso}
                data-bot="plumbing-service-date"
                onChange={(event) => setServiceIso(event.target.value)}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Note
              <input
                className={field}
                value={note}
                maxLength={400}
                data-bot="plumbing-service-note"
                placeholder="What was checked. Leave out phone numbers, prices, and codes."
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="submit" className={chipOn} data-bot="plumbing-service-save">
              Save log
            </button>
            <button type="button" className={chipIdle} onClick={() => setActiveId(null)}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm" data-bot="plumbing-systems">
          <caption className="mb-2 text-left text-xs uppercase tracking-[0.16em] text-[var(--uml-muted)]">
            System maintenance
          </caption>
          <thead>
            <tr className="border-b border-[var(--uml-line)] text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
              <th scope="col" className="px-2 py-2 font-medium">House</th>
              <th scope="col" className="px-2 py-2 font-medium">System</th>
              <th scope="col" className="px-2 py-2 font-medium">Interval</th>
              <th scope="col" className="px-2 py-2 font-medium">Last service</th>
              <th scope="col" className="px-2 py-2 font-medium">Status</th>
              <th scope="col" className="px-2 py-2 font-medium">Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                className="border-b border-[var(--uml-line)] align-top"
                data-bot="plumbing-system"
                data-house={row.house}
                data-kind={row.kind}
                data-status={row.status}
              >
                <td className="px-2 py-3">
                  <p>{row.houseLabel}</p>
                  <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">{sewerLine(row)}</p>
                </td>
                <td className="px-2 py-3">
                  <p>{row.label}</p>
                  <p className="mt-1 text-xs leading-5 text-[var(--uml-muted)]">{row.detail}</p>
                </td>
                <td className="px-2 py-3">{row.intervalDays} days</td>
                <td className="px-2 py-3">{row.lastServiceIso ?? 'Not logged'}</td>
                <td className={`px-2 py-3 ${statusClass(row.status)}`}>{row.statusLabel}</td>
                <td className="px-2 py-3">
                  <button
                    type="button"
                    className={chipOn}
                    data-bot={`plumbing-log-${row.id}`}
                    onClick={() => openLog(row.id)}
                  >
                    Log Service
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm" data-bot="plumbing-history">
          <caption className="mb-2 text-left text-xs uppercase tracking-[0.16em] text-[var(--uml-muted)]">
            Service history
          </caption>
          <thead>
            <tr className="border-b border-[var(--uml-line)] text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
              <th scope="col" className="px-2 py-2 font-medium">Date</th>
              <th scope="col" className="px-2 py-2 font-medium">House</th>
              <th scope="col" className="px-2 py-2 font-medium">System</th>
              <th scope="col" className="px-2 py-2 font-medium">Note</th>
              <th scope="col" className="px-2 py-2 font-medium">Action</th>
            </tr>
          </thead>
          <tbody>
            {history.length === 0 ? (
              <tr>
                <td className="px-2 py-3 text-[var(--uml-muted)]" colSpan={5}>
                  No service has been logged.
                </td>
              </tr>
            ) : (
              history.map((entry) => (
                <tr key={entry.id} className="border-b border-[var(--uml-line)] align-top" data-bot="plumbing-history-row">
                  <td className="px-2 py-3">{entry.serviceIso}</td>
                  <td className="px-2 py-3">{entry.houseLabel}</td>
                  <td className="px-2 py-3">{entry.label}</td>
                  <td className="px-2 py-3">{entry.note || '—'}</td>
                  <td className="px-2 py-3">
                    <button
                      type="button"
                      className={chipIdle}
                      data-bot={`plumbing-delete-${entry.id}`}
                      onClick={() => onDelete(entry)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
