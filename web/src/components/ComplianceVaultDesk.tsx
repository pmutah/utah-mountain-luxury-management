/**
 * Side 1 owner desk for STR permits, insurance, and life-safety renewals.
 *
 * Color comes only from `--uml-*` tokens, so Alpine Pine and Fresh Snow both carry the type.
 * A read-only partner passes `hideLindon` and never sees Lindon rows. Renewal dates stay blank
 * until the owner enters one. Notes drop SSNs, account numbers, door codes, and Wi-Fi passwords.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Download, ShieldCheck } from 'lucide-react';
import { currentDayIso } from '../lib/months';
import {
  HOUSE_LABEL,
  RENEWAL_STATUSES,
  STATUS_LABEL,
  complianceAlerts,
  complianceCounts,
  complianceRows,
  complianceStatusSummary,
  emptyVault,
  exportComplianceCsv,
  exportComplianceJson,
  isIsoDate,
  loadVault,
  projectVault,
  saveVault,
  setRenewal,
  visibleHouses,
  type ComplianceHouseId,
  type ComplianceRow,
  type ComplianceVaultState,
  type RenewalStatus,
} from '../lib/compliance-vault';

type HouseFilter = ComplianceHouseId | 'all';

const chipIdle = 'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn = 'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const field =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)] outline-none';

function readInitial(hideLindon: boolean): ComplianceVaultState {
  if (typeof window === 'undefined') return projectVault(emptyVault(), { hideLindon });
  return loadVault(window.localStorage, { hideLindon });
}

function countClass(status: RenewalStatus): string {
  if (status === 'overdue') return 'text-[var(--uml-danger)]';
  if (status === 'due_30_days' || status === 'due_90_days') return 'text-[var(--uml-gold)]';
  if (status === 'current') return 'text-[var(--uml-glacier)]';
  return 'text-[var(--uml-muted)]';
}

function statusClass(status: RenewalStatus): string {
  if (status === 'overdue') return 'border-[var(--uml-danger)] text-[var(--uml-danger)]';
  if (status === 'due_30_days') return 'border-[var(--uml-gold)] text-[var(--uml-gold)]';
  if (status === 'due_90_days') return 'border-[var(--uml-gold)] text-[var(--uml-gold)]';
  if (status === 'current') return 'border-[var(--uml-glacier)] text-[var(--uml-glacier)]';
  return 'border-[var(--uml-line)] text-[var(--uml-muted)]';
}

function countdownLabel(days: number): string {
  const count = Math.abs(days);
  const unit = count === 1 ? 'day' : 'days';
  if (days < 0) return `${count} ${unit} overdue`;
  if (days === 0) return 'Due today';
  return `${count} ${unit} out`;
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

export function ComplianceVaultDesk({ hideLindon = false, todayIso }: { hideLindon?: boolean; todayIso?: string }) {
  const today = todayIso && isIsoDate(todayIso) ? todayIso : currentDayIso();
  const [state, setState] = useState<ComplianceVaultState>(() => readInitial(hideLindon));
  const [houseFilter, setHouseFilter] = useState<HouseFilter>('all');
  const [notice, setNotice] = useState('');
  const hideRef = useRef(hideLindon);
  const activeHouse: HouseFilter = hideLindon && houseFilter === 'lindon' ? 'all' : houseFilter;
  const query = useMemo(
    () => ({ hideLindon, house: activeHouse, todayIso: today }),
    [hideLindon, activeHouse, today],
  );
  const rows = useMemo(() => complianceRows(state, query), [state, query]);
  const counts = useMemo(() => complianceCounts(rows), [rows]);
  const alerts = useMemo(() => complianceAlerts(rows), [rows]);
  const summary = useMemo(() => complianceStatusSummary(state, query), [state, query]);
  const urgent = alerts.filter((alert) => alert.status === 'overdue' || alert.status === 'due_30_days');
  const houses: ComplianceHouseId[] = activeHouse === 'all' ? visibleHouses(hideLindon) : [activeHouse];

  useEffect(() => {
    if (hideLindon && houseFilter === 'lindon') setHouseFilter('all');
  }, [hideLindon, houseFilter]);

  useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    setState(readInitial(hideLindon));
  }, [hideLindon]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    saveVault(window.localStorage, state, { hideLindon });
  }, [state, hideLindon]);

  function commit(row: ComplianceRow, renewsOn: string | null, note: string) {
    const result = setRenewal(state, { house: row.house, item: row.item, renewsOn, note }, { hideLindon });
    if (!result.ok) {
      if (result.reason === 'hidden') setNotice('That house is not on this desk.');
      else if (result.reason === 'invalid_date') setNotice('Enter a real renewal date, or clear the field.');
      else setNotice('That check is not on this house.');
      return;
    }
    setNotice('');
    setState(result.state);
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summary);
      setNotice('Copied the compliance status summary.');
    } catch {
      setNotice('Select the summary below to copy it.');
    }
  }

  function exportCsv() {
    download(`uml-compliance-${today}.csv`, 'text/csv', exportComplianceCsv(state, query));
    setNotice('Exported the compliance CSV for this view.');
  }

  function exportJson() {
    download(`uml-compliance-${today}.json`, 'application/json', exportComplianceJson(state, query));
    setNotice('Exported the compliance JSON for this view.');
  }

  return (
    <section
      data-bot="compliance-vault-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={today}
      className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Compliance vault"
    >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner compliance</p>
          <h2 className="mt-1 flex items-center gap-2 font-display text-3xl text-[var(--uml-ink)]">
            <ShieldCheck className="h-7 w-7 text-[var(--uml-gold)]" aria-hidden="true" />
            License, insurance, and life safety
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">
            STR permits, Utah transient room tax, liability insurance, and life-safety checks. A date stays blank until you enter one.
          </p>
        </div>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {RENEWAL_STATUSES.map((status) => (
          <div
            key={status}
            data-bot={`compliance-badge-${status}`}
            data-count={counts[status]}
            className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-4 py-3"
          >
            <p className={`font-display text-3xl ${countClass(status)}`}>{counts[status]}</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{STATUS_LABEL[status]}</p>
          </div>
        ))}
      </div>

      {urgent.length > 0 ? (
        <p data-bot="compliance-urgent" className="mt-4 flex items-center gap-2 text-sm text-[var(--uml-gold)]" role="status">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          {urgent.length} {urgent.length === 1 ? 'renewal needs' : 'renewals need'} attention within 30 days or sooner.
        </p>
      ) : (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]">Nothing is overdue or due within 30 days in this view.</p>
      )}

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
        <button
          type="button"
          data-bot="compliance-house-all"
          aria-pressed={activeHouse === 'all'}
          className={activeHouse === 'all' ? chipOn : chipIdle}
          onClick={() => setHouseFilter('all')}
        >
          All houses
        </button>
        {visibleHouses(hideLindon).map((house) => (
          <button
            key={house}
            type="button"
            data-bot={`compliance-house-${house}`}
            aria-pressed={activeHouse === house}
            className={activeHouse === house ? chipOn : chipIdle}
            onClick={() => setHouseFilter(house)}
          >
            {HOUSE_LABEL[house]}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot="compliance-copy-summary" onClick={() => void copySummary()} className={chipOn}>
          Copy summary
        </button>
        <button type="button" data-bot="compliance-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          CSV
        </button>
        <button type="button" data-bot="compliance-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          JSON
        </button>
      </div>

      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status">
          {notice}
        </p>
      ) : null}

      <pre
        data-bot="compliance-summary"
        className="mt-4 max-h-64 overflow-auto whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4 text-sm leading-6 text-[var(--uml-ink)]"
      >
        {summary}
      </pre>

      <div className="mt-6 space-y-6">
        {houses.map((house) => (
          <section key={house} data-bot={`compliance-house-panel-${house}`} aria-label={HOUSE_LABEL[house]}>
            <h3 className="font-display text-2xl text-[var(--uml-ink)]">{HOUSE_LABEL[house]}</h3>
            <div className="mt-3 grid gap-3">
              {rows
                .filter((row) => row.house === house)
                .map((row) => (
                  <article
                    key={row.item}
                    data-bot={`compliance-row-${row.house}-${row.item}`}
                    data-status={row.status}
                    className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h4 className="text-base text-[var(--uml-ink)]">{row.label}</h4>
                        <p className="mt-1 text-sm text-[var(--uml-muted)]">{row.detail}</p>
                        <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">{row.grounds}</p>
                      </div>
                      <span
                        data-bot={`compliance-status-${row.house}-${row.item}`}
                        className={`rounded-full border px-2 py-1 text-[10px] uppercase tracking-[0.14em] ${statusClass(row.status)}`}
                      >
                        {STATUS_LABEL[row.status]}
                      </span>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <label className="block text-xs text-[var(--uml-muted)]" htmlFor={`compliance-date-${row.house}-${row.item}`}>
                        Renewal date
                        <input
                          id={`compliance-date-${row.house}-${row.item}`}
                          data-bot={`compliance-date-${row.house}-${row.item}`}
                          type="date"
                          value={row.renewsOn ?? ''}
                          autoComplete="off"
                          onChange={(event) => commit(row, event.target.value === '' ? null : event.target.value, row.note)}
                          className={field}
                        />
                      </label>
                      <label className="block text-xs text-[var(--uml-muted)]" htmlFor={`compliance-note-${row.house}-${row.item}`}>
                        Short note
                        <input
                          id={`compliance-note-${row.house}-${row.item}`}
                          data-bot={`compliance-note-${row.house}-${row.item}`}
                          type="text"
                          maxLength={280}
                          value={row.note}
                          autoComplete="off"
                          placeholder="Service note. Secrets are removed."
                          onChange={(event) => commit(row, row.renewsOn, event.target.value)}
                          className={field}
                        />
                      </label>
                    </div>
                    <p className="mt-2 text-xs text-[var(--uml-muted)]" data-bot={`compliance-days-${row.house}-${row.item}`}>
                      {row.daysUntil == null ? 'No renewal date on file.' : countdownLabel(row.daysUntil)}
                    </p>
                  </article>
                ))}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
