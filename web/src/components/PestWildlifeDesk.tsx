/**
 * Side 1 owner desk for pest treatments, wildlife proofing, and perimeter sightings.
 *
 * The log starts empty. Proofing checks start unverified until someone walks the house.
 * A partner session passes `hideLindon` and never sees that house.
 * Notes drop phones, prices, door codes, and amenities that belong on a different house.
 * Persists through savePestState at uml-pest-wildlife-v1.
 */
import * as React from 'react';
import { Check, Copy, Download, RotateCcw, Trash2 } from 'lucide-react';
import {
  CADENCE_LABEL,
  HOUSE_AREA,
  HOUSE_PILL,
  KIND_LABEL,
  PEST_HONESTY_NOTICE,
  PEST_KINDS,
  PEST_SEVERITIES,
  PEST_STATUSES,
  SEVERITY_LABEL,
  STATUS_LABEL,
  addPestRecord,
  cyclePestStatus,
  deletePestRecord,
  emptyPestState,
  exportPestCsv,
  exportPestJson,
  formatPestSummaryText,
  listPestRecords,
  listProofingCheckpoints,
  loadPestState,
  pestRefusalMessage,
  projectPestState,
  proofingProgress,
  resetVisiblePestState,
  resolvePestToday,
  savePestState,
  summarizePestStatus,
  toggleProofingCheckpoint,
  visiblePestHouses,
  zoneLabel,
  zonesForHouse,
  type PestHouseId,
  type PestKind,
  type PestSeverity,
  type PestState,
  type PestStatus,
} from '../lib/pest-wildlife-log';

export type PestWildlifeDeskProps = {
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="pest-wildlife-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="pest-wildlife-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="pest-wildlife-desk"] button,
[data-bot="pest-wildlife-desk"] input,
[data-bot="pest-wildlife-desk"] select,
[data-bot="pest-wildlife-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="pest-wildlife-desk"] *,
  [data-bot="pest-wildlife-desk"] *::before,
  [data-bot="pest-wildlife-desk"] *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipIdle =
  'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn =
  'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const field =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]';

type HouseFilter = 'all' | PestHouseId;
type StatusFilter = 'all' | PestStatus;

type Draft = {
  house: PestHouseId;
  zoneId: string;
  kind: PestKind;
  severity: PestSeverity;
  dateIso: string;
  note: string;
};

function blankDraft(hideLindon: boolean, today: string): Draft {
  const house = visiblePestHouses(hideLindon)[0] ?? 'river';
  const zoneId = zonesForHouse(house, { hideLindon })[0]?.id ?? '';
  return {
    house,
    zoneId,
    kind: 'perimeter_service',
    severity: 'routine',
    dateIso: today,
    note: '',
  };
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

function severityClass(severity: PestSeverity): string {
  if (severity === 'urgent') return 'text-[var(--uml-danger)]';
  if (severity === 'watch') return 'text-[var(--uml-gold)]';
  return 'text-[var(--uml-muted)]';
}

function statusClass(status: PestStatus): string {
  if (status === 'resolved') return 'text-[var(--uml-success)]';
  if (status === 'scheduled') return 'text-[var(--uml-glacier)]';
  return 'text-[var(--uml-gold)]';
}

function nextStatusLabel(status: PestStatus): string {
  if (status === 'open') return 'Mark scheduled';
  if (status === 'scheduled') return 'Mark resolved';
  return 'Reopen';
}

/**
 * Owner pest, wildlife, and perimeter desk for River, Ranch, and Lindon.
 * Lindon drops out of the desk, the counts, and the exports when `hideLindon` is set.
 */
export function PestWildlifeDesk({ hideLindon = false, todayIso }: PestWildlifeDeskProps) {
  const today = resolvePestToday(todayIso);
  const [houseFilter, setHouseFilter] = React.useState<HouseFilter>('all');
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>('all');
  const [state, setState] = React.useState<PestState>(() => projectPestState(emptyPestState(), { hideLindon }));
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon, today));
  const [message, setMessage] = React.useState('');

  React.useEffect(() => {
    setState(loadPestState(window.localStorage, { hideLindon }));
  }, [hideLindon]);

  const visibleHouses = visiblePestHouses(hideLindon);
  const activeHouse: HouseFilter =
    houseFilter !== 'all' && visibleHouses.includes(houseFilter) ? houseFilter : 'all';
  const summary = summarizePestStatus(state.records, today, { hideLindon });
  const progress = proofingProgress(state.checkpoints, { hideLindon });
  const sections = summary.houses.filter((house) => activeHouse === 'all' || house.house === activeHouse);
  const records = listPestRecords(state, { hideLindon, house: activeHouse, status: statusFilter });
  const formHouses = activeHouse === 'all' ? visibleHouses : visibleHouses.filter((house) => house === activeHouse);
  const zoneChoices = zonesForHouse(draft.house, { hideLindon });
  const statusFilters: Array<'all' | PestStatus> = ['all', ...PEST_STATUSES];
  const houseFilters: HouseFilter[] = ['all', ...visibleHouses];

  React.useEffect(() => {
    if (hideLindon && houseFilter === 'lindon') setHouseFilter('all');
  }, [hideLindon, houseFilter]);

  React.useEffect(() => {
    const allowed = houseFilter !== 'all' && visibleHouses.includes(houseFilter) ? [houseFilter] : visibleHouses;
    setDraft((current) => {
      const house = allowed.includes(current.house) ? current.house : (allowed[0] ?? 'river');
      const zones = zonesForHouse(house, { hideLindon });
      const zoneId = zones.some((zone) => zone.id === current.zoneId) ? current.zoneId : (zones[0]?.id ?? '');
      if (house === current.house && zoneId === current.zoneId) return current;
      return { ...current, house, zoneId };
    });
  }, [hideLindon, houseFilter, visibleHouses]);

  function persist(next: PestState) {
    setState(next);
    if (typeof window === 'undefined') return;
    savePestState(window.localStorage, next, { hideLindon });
  }

  function chooseHouse(house: PestHouseId) {
    const zones = zonesForHouse(house, { hideLindon });
    setDraft((current) => ({
      ...current,
      house,
      zoneId: zones.some((zone) => zone.id === current.zoneId) ? current.zoneId : (zones[0]?.id ?? ''),
    }));
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const result = addPestRecord(
      state,
      {
        house: draft.house,
        zoneId: draft.zoneId,
        kind: draft.kind,
        severity: draft.severity,
        dateIso: draft.dateIso,
        note: draft.note,
      },
      { hideLindon },
    );
    if (!result.ok) {
      setMessage(pestRefusalMessage(result.reason));
      return;
    }
    persist(result.state);
    setDraft((current) => ({ ...current, note: '' }));
    setMessage('Logged.');
  }

  async function onCopy() {
    const text = formatPestSummaryText(state, { hideLindon, todayIso: today });
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      setMessage('Copy is unavailable. Export the summary instead.');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Summary copied.');
    } catch {
      setMessage('Copy did not finish. Export the summary instead.');
    }
  }

  return (
    <section data-bot="pest-wildlife-desk" className="rounded-3xl p-4 sm:p-6">
      <style>{DESK_CSS}</style>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[var(--uml-muted)]">Owner desk</p>
          <h2 className="mt-1 text-2xl text-[var(--uml-ink)]">Pest, wildlife, and perimeter</h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">
            Seasonal treatments, exterior sealing, canyon wildlife proofing, and guest or cleaner sightings. The log
            starts empty. As of {today}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={chipIdle} data-bot="pest-copy-summary" onClick={() => void onCopy()}>
            <Copy className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Copy Summary
          </button>
          <button
            type="button"
            className={chipIdle}
            data-bot="pest-export-csv"
            onClick={() => download('pest-wildlife-summary.csv', 'text/csv;charset=utf-8', exportPestCsv(state, { hideLindon, todayIso: today }))}
          >
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            className={chipIdle}
            data-bot="pest-export-json"
            onClick={() =>
              download(
                'pest-wildlife-summary.json',
                'application/json',
                exportPestJson(state, { hideLindon, todayIso: today }),
              )
            }
          >
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Export JSON
          </button>
          <button
            type="button"
            className={chipIdle}
            data-bot="pest-reset"
            onClick={() => {
              persist(resetVisiblePestState(state, { hideLindon }));
              setMessage('Visible houses cleared.');
            }}
          >
            <RotateCcw className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Reset Visible
          </button>
        </div>
      </div>

      <p data-bot="pest-honesty" className="mt-4 text-sm text-[var(--uml-muted)]">
        {PEST_HONESTY_NOTICE}
      </p>
      <p className="mt-1 text-xs text-[var(--uml-muted)]">
        {hideLindon
          ? 'Clears River and Ranch on this desk. Hidden records stay in storage.'
          : 'Clears every house on this desk.'}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4" data-bot="pest-kpis">
        <Kpi label="Open Items" value={String(summary.openItems)} bot="pest-kpi-open" />
        <Kpi label="Urgent" value={String(summary.urgent)} bot="pest-kpi-urgent" tone={summary.urgent > 0 ? 'danger' : 'ink'} />
        <Kpi label="Houses Current" value={String(summary.housesCurrent)} bot="pest-kpi-current" detail={`of ${summary.houses.length}`} />
        <Kpi
          label="Proofing Checkpoints Verified"
          value={String(progress.verified)}
          bot="pest-kpi-proofing"
          detail={`of ${progress.total}`}
        />
      </div>

      <div className="mt-4 flex flex-wrap gap-2" data-bot="pest-house-filter">
        {houseFilters.map((id) => (
          <button
            key={id}
            type="button"
            className={activeHouse === id || (id === 'all' && activeHouse === 'all') ? chipOn : chipIdle}
            aria-pressed={activeHouse === id}
            data-bot={`pest-filter-${id}`}
            onClick={() => {
              setHouseFilter(id);
              if (id !== 'all') chooseHouse(id);
            }}
          >
            {id === 'all' ? 'All' : HOUSE_PILL[id]}
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2" data-bot="pest-status-filter">
        {statusFilters.map((id) => (
          <button
            key={id}
            type="button"
            className={statusFilter === id ? chipOn : chipIdle}
            aria-pressed={statusFilter === id}
            data-bot={`pest-status-filter-${id}`}
            onClick={() => setStatusFilter(id)}
          >
            {id === 'all' ? 'All' : STATUS_LABEL[id]}
          </button>
        ))}
      </div>

      {message ? (
        <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="pest-message" aria-live="polite">
          {message}
        </p>
      ) : null}

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="space-y-4">
          {sections.map((house) => {
            const checks = listProofingCheckpoints(state, { hideLindon, house: house.house });
            return (
              <section key={house.house} data-bot={`pest-house-${house.house}`} className="rounded-2xl border border-[var(--uml-line)] p-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-lg text-[var(--uml-ink)]">{house.label}</h3>
                  <p className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" data-bot={`pest-cadence-${house.house}`}>
                    {CADENCE_LABEL[house.cadence]}
                    {house.daysSince === null ? '' : ` · ${house.daysSince}d`}
                  </p>
                </div>
                <p className="mt-1 text-sm text-[var(--uml-muted)]">{HOUSE_AREA[house.house]}</p>
                <ul className="mt-3 grid gap-2">
                  {checks.map((check) => (
                    <li key={check.id}>
                      <button
                        type="button"
                        className="flex w-full items-start gap-3 rounded-xl border border-[var(--uml-line)] px-3 py-2 text-left"
                        aria-pressed={check.verified}
                        data-bot={`pest-checkpoint-${check.id}`}
                        onClick={() => {
                          const result = toggleProofingCheckpoint(state, check.id, { hideLindon });
                          if (!result.ok) {
                            setMessage(pestRefusalMessage(result.reason));
                            return;
                          }
                          persist(result.state);
                        }}
                      >
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${check.verified ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]' : 'border-[var(--uml-line)]'}`}
                          aria-hidden="true"
                        >
                          {check.verified ? <Check className="h-3.5 w-3.5" /> : null}
                        </span>
                        <span>
                          <span className="block text-sm text-[var(--uml-ink)]">{check.label}</span>
                          <span className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                            {check.verified ? 'Verified' : 'Unverified'}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        <div className="space-y-4">
          <form data-bot="pest-log-form" className="rounded-2xl border border-[var(--uml-line)] p-3" onSubmit={onSubmit}>
            <h3 className="text-lg text-[var(--uml-ink)]">Log Service / Sighting</h3>
            <p className="mt-1 text-xs text-[var(--uml-muted)]">Leave phones, prices, and door codes off this note.</p>
            <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              House
              <select
                className={field}
                data-bot="pest-form-house"
                value={draft.house}
                onChange={(event) => {
                  const house = event.target.value as PestHouseId;
                  if (visibleHouses.includes(house)) chooseHouse(house);
                }}
              >
                {formHouses.map((house) => (
                  <option key={house} value={house}>
                    {HOUSE_PILL[house]}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Zone
              <select
                className={field}
                data-bot="pest-form-zone"
                value={draft.zoneId}
                onChange={(event) => setDraft((current) => ({ ...current, zoneId: event.target.value }))}
              >
                {zoneChoices.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                Kind
                <select
                  className={field}
                  data-bot="pest-form-kind"
                  value={draft.kind}
                  onChange={(event) => setDraft((current) => ({ ...current, kind: event.target.value as PestKind }))}
                >
                  {PEST_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {KIND_LABEL[kind]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                Severity
                <select
                  className={field}
                  data-bot="pest-form-severity"
                  value={draft.severity}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, severity: event.target.value as PestSeverity }))
                  }
                >
                  {PEST_SEVERITIES.map((severity) => (
                    <option key={severity} value={severity}>
                      {SEVERITY_LABEL[severity]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Date
              <input
                className={field}
                data-bot="pest-form-date"
                type="date"
                value={draft.dateIso}
                onChange={(event) => setDraft((current) => ({ ...current, dateIso: event.target.value }))}
                required
              />
            </label>
            <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Note
              <textarea
                className={field}
                data-bot="pest-form-note"
                rows={3}
                maxLength={400}
                value={draft.note}
                autoComplete="off"
                onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))}
              />
            </label>
            <button
              type="submit"
              className={`${chipOn} mt-3`}
              data-bot="pest-form-save"
              disabled={zoneChoices.length === 0}
            >
              Log service / sighting
            </button>
          </form>

          <div data-bot="pest-log" className="rounded-2xl border border-[var(--uml-line)] p-3">
            <h3 className="text-lg text-[var(--uml-ink)]">Log</h3>
            {records.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--uml-muted)]">No treatments or sightings logged yet.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {records.map((row) => (
                  <li key={row.id} data-bot={`pest-record-${row.id}`} className="rounded-xl border border-[var(--uml-line)] p-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm text-[var(--uml-ink)]">
                        {HOUSE_PILL[row.house]} · {zoneLabel(row.zoneId)}
                      </p>
                      <p className="text-xs text-[var(--uml-muted)]">{row.dateIso}</p>
                    </div>
                    <p className="mt-1 text-sm text-[var(--uml-ink)]">
                      {KIND_LABEL[row.kind]} · <span className={severityClass(row.severity)}>{SEVERITY_LABEL[row.severity]}</span> ·{' '}
                      <span className={statusClass(row.status)}>{STATUS_LABEL[row.status]}</span>
                    </p>
                    {row.note ? <p className="mt-1 break-words text-sm text-[var(--uml-muted)]">{row.note}</p> : null}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className={chipIdle}
                        data-bot="pest-status"
                        onClick={() => {
                          const result = cyclePestStatus(state, row.id, { hideLindon });
                          if (!result.ok) {
                            setMessage(pestRefusalMessage(result.reason));
                            return;
                          }
                          persist(result.state);
                        }}
                      >
                        {nextStatusLabel(row.status)}
                      </button>
                      <button
                        type="button"
                        className={chipIdle}
                        data-bot="pest-delete"
                        onClick={() => {
                          const result = deletePestRecord(state, row.id, { hideLindon });
                          if (!result.ok) {
                            setMessage(pestRefusalMessage(result.reason));
                            return;
                          }
                          persist(result.state);
                          setMessage('Row removed.');
                        }}
                      >
                        <Trash2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Kpi({ label, value, bot, detail, tone = 'ink' }: { label: string; value: string; bot: string; detail?: string; tone?: 'ink' | 'danger' }) {
  return (
    <div className="rounded-2xl border border-[var(--uml-line)] px-3 py-3" data-bot={bot}>
      <p className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">{label}</p>
      <p className={`mt-1 text-2xl ${tone === 'danger' ? 'text-[var(--uml-danger)]' : 'text-[var(--uml-ink)]'}`}>{value}</p>
      {detail ? <p className="text-xs text-[var(--uml-muted)]">{detail}</p> : null}
    </div>
  );
}
