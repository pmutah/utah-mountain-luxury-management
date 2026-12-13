/**
 * Schedule E document checklist for the owner dashboard.
 *
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the shared --uml-* tokens.
 *
 * Organizational checklist only. It does not give tax advice or compute tax figures.
 * A partner session passes `hideLindon` and never sees Lindon. Lindon rows already
 * in localStorage stay put when that session saves.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Download } from 'lucide-react';
import {
  DOC_NOTE_MAX,
  HOUSE_LABEL,
  ITEM_STATUSES,
  MAX_TAX_YEAR,
  MIN_TAX_YEAR,
  STATUS_LABEL,
  buildYearChecklist,
  cpaPacketChecklist,
  cpaPacketCsv,
  loadLedger,
  recordItem,
  resolveTaxYear,
  saveLedger,
  visibleHouses,
  type ItemStatus,
  type ScheduleEHouseId,
  type ScheduleELedger,
} from '../lib/schedule-e-readiness';

function readInitial(hideLindon: boolean): ScheduleELedger {
  if (typeof window === 'undefined') return { version: 1, items: [] };
  return loadLedger(window.localStorage, { hideLindon });
}

function downloadCsv(filename: string, body: string) {
  const blob = new Blob([body], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function chipClass(active: boolean): string {
  return active
    ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
    : 'border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]';
}

export function ScheduleEChecklistDesk({
  hideLindon = false,
  defaultTaxYear,
}: {
  hideLindon?: boolean;
  defaultTaxYear?: number;
}) {
  const [year, setYear] = useState(() => resolveTaxYear(defaultTaxYear, new Date().getFullYear()));
  const [house, setHouse] = useState<ScheduleEHouseId>('ranch');
  const [ledger, setLedger] = useState<ScheduleELedger>(() => readInitial(hideLindon));
  const [notice, setNotice] = useState('');
  const hideRef = useRef(hideLindon);
  const houses = visibleHouses(hideLindon);
  const activeHouse = houses.includes(house) ? house : 'ranch';

  useEffect(() => {
    if (hideLindon && house === 'lindon') setHouse('ranch');
  }, [hideLindon, house]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (hideRef.current !== hideLindon) {
      hideRef.current = hideLindon;
      setLedger(loadLedger(window.localStorage, { hideLindon }));
      return;
    }
    saveLedger(window.localStorage, ledger, { hideLindon });
  }, [ledger, hideLindon]);

  const packet = useMemo(() => buildYearChecklist(ledger, year, { hideLindon }), [ledger, year, hideLindon]);
  const active = packet.houses.find((entry) => entry.house === activeHouse) ?? packet.houses[0];

  function setStatus(category: (typeof active.items)[number]['category'], status: ItemStatus) {
    if (!active) return;
    const current = active.items.find((item) => item.category === category);
    setLedger((prev) =>
      recordItem(
        prev,
        {
          taxYear: year,
          house: active.house,
          category,
          status,
          note: current?.note ?? '',
        },
        { hideLindon },
      ),
    );
  }

  function setNote(category: (typeof active.items)[number]['category'], note: string) {
    if (!active) return;
    const current = active.items.find((item) => item.category === category);
    setLedger((prev) =>
      recordItem(
        prev,
        {
          taxYear: year,
          house: active.house,
          category,
          status: current?.status ?? 'missing',
          note,
        },
        { hideLindon },
      ),
    );
  }

  function copyChecklist() {
    const text = cpaPacketChecklist(ledger, year, { hideLindon });
    const done = () => setNotice('CPA checklist copied.');
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).then(done).catch(() => setNotice('Copy failed. Export the CSV instead.'));
      return;
    }
    setNotice('Copy is unavailable in this browser. Export the CSV instead.');
  }

  function exportCsv() {
    downloadCsv(`cpa-packet-checklist-${year}.csv`, cpaPacketCsv(ledger, year, { hideLindon }));
    setNotice('CSV exported for this tax year.');
  }

  return (
    <section
      className="uml-panel rounded-3xl p-5 text-[var(--uml-ink)] sm:p-6"
      data-bot="schedule-e-checklist-desk"
      data-themes="alpine-pine fresh-snow"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-tax-year={year}
      data-house={activeHouse}
      data-percent={packet.percent}
      data-complete={packet.complete}
      data-total={packet.total}
      aria-label="Schedule E document checklist"
    >
      <p className="uml-kicker">Alpine Pine · Fresh Snow</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl">Schedule E document checklist</h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">
            {houses.map((id) => HOUSE_LABEL[id]).join(', ')}. Mark each source document, then copy the packet or export a CSV.
            Dollar amounts stay in the source documents.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="schedule-e-copy"
            onClick={copyChecklist}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy CPA checklist
          </button>
          <button
            type="button"
            data-bot="schedule-e-export-csv"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      <p data-bot="schedule-e-disclaimer" className="mt-3 max-w-3xl text-sm text-[var(--uml-muted)]">
        {packet.disclaimer}
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-2" role="group" aria-label="Tax year">
        <button
          type="button"
          data-bot="schedule-e-year-prev"
          className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.14em] ${chipClass(false)} disabled:opacity-40`}
          onClick={() => setYear((current) => resolveTaxYear(current - 1, current))}
          disabled={year <= MIN_TAX_YEAR}
        >
          Previous year
        </button>
        <p data-bot="schedule-e-tax-year" className="font-display min-w-16 text-center text-2xl">
          {year}
        </p>
        <button
          type="button"
          data-bot="schedule-e-year-next"
          className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.14em] ${chipClass(false)} disabled:opacity-40`}
          onClick={() => setYear((current) => resolveTaxYear(current + 1, current))}
          disabled={year >= MAX_TAX_YEAR}
        >
          Next year
        </button>
      </div>

      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--uml-line)]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={packet.percent}
        aria-label="Overall checklist completion"
        data-bot="schedule-e-progress"
        data-percent={packet.percent}
      >
        <div className="h-full rounded-full bg-[var(--uml-gold)]" style={{ width: `${packet.percent}%` }} />
      </div>
      <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="schedule-e-overall">
        {packet.percent}% complete ({packet.complete} of {packet.total}). {packet.missing.length} missing.
      </p>

      <div className="mt-5 flex flex-wrap gap-1.5" role="group" aria-label="House">
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`schedule-e-house-${id}`}
            aria-pressed={activeHouse === id}
            onClick={() => setHouse(id)}
            className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.14em] ${chipClass(activeHouse === id)}`}
          >
            {HOUSE_LABEL[id]}
          </button>
        ))}
      </div>

      {active ? (
        <div className="mt-5">
          <h3 className="font-display text-2xl">{active.label}</h3>
          <p className="mt-1 text-sm text-[var(--uml-muted)]" data-bot="schedule-e-ownership">
            Ownership: {active.ownership}
          </p>
          <p className="mt-1 text-sm text-[var(--uml-muted)]">
            {active.percent}% ({active.complete} of {active.total} complete)
          </p>
          <div
            className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--uml-line)]"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={active.percent}
            aria-label={`${active.label} completion`}
            data-bot="schedule-e-house-progress"
            data-percent={active.percent}
          >
            <div className="h-full rounded-full bg-[var(--uml-gold)]" style={{ width: `${active.percent}%` }} />
          </div>

          <div className="mt-4 grid gap-3">
            {active.items.map((item) => (
              <article
                key={item.category}
                className="rounded-2xl border border-[var(--uml-line)] p-4"
                data-bot={`schedule-e-item-${item.category}`}
                data-status={item.status}
              >
                <h4 className="text-base font-semibold">{item.label}</h4>
                <p className="mt-1 text-sm text-[var(--uml-muted)]">{item.detail}</p>
                <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={`${item.label} status`}>
                  {ITEM_STATUSES.map((status) => (
                    <button
                      key={status}
                      type="button"
                      data-bot={`schedule-e-status-${active.house}-${item.category}-${status}`}
                      aria-pressed={item.status === status}
                      onClick={() => setStatus(item.category, status)}
                      className={`rounded-full border px-3 py-1.5 text-xs ${chipClass(item.status === status)}`}
                    >
                      {STATUS_LABEL[status]}
                    </button>
                  ))}
                </div>
                <label className="mt-3 block" htmlFor={`schedule-e-note-${active.house}-${item.category}`}>
                  <span className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Document location</span>
                  <input
                    id={`schedule-e-note-${active.house}-${item.category}`}
                    data-bot={`schedule-e-note-${active.house}-${item.category}`}
                    value={item.note}
                    maxLength={DOC_NOTE_MAX}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="Folder, binder, or file name"
                    onChange={(event) => setNote(item.category, event.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)] outline-none"
                  />
                </label>
              </article>
            ))}
          </div>
        </div>
      ) : null}

      <section className="mt-6" aria-label="Missing documents" data-bot="schedule-e-missing">
        <h3 className="text-sm font-semibold uppercase tracking-[0.14em]">Missing documents</h3>
        {packet.missing.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--uml-muted)]">None. Every visible document is ready or not applicable.</p>
        ) : (
          <ul className="mt-2 grid gap-1 text-sm text-[var(--uml-muted)]">
            {packet.missing.map((item) => (
              <li key={`${item.house}:${item.category}`}>
                {HOUSE_LABEL[item.house]} — {item.label}
              </li>
            ))}
          </ul>
        )}
      </section>

      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="schedule-e-notice">
          {notice}
        </p>
      ) : null}
    </section>
  );
}
