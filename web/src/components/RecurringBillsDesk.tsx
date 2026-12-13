/**
 * Side 1 owner desk for monthly utilities, property tax, and recurring bills.
 *
 * Alpine Pine and Fresh Snow both come from `--uml-*` tokens.
 * The schedule starts empty. A template adds the bill, not a price.
 * A partner session passes `hideLindon` and never sees Lindon bills.
 * Notes drop account numbers, routing numbers, card numbers, passwords, door codes, and phone numbers.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { CalendarClock, Copy, Download } from 'lucide-react';
import {
  BILL_CADENCES,
  BILL_CATEGORIES,
  BILL_STATUSES,
  BILLS_DISCLAIMER,
  CADENCE_LABEL,
  CATEGORY_LABEL,
  HOUSE_LABEL,
  STATUS_LABEL,
  addBill,
  applyBillTemplate,
  billRunway,
  billTemplates,
  deleteBill,
  duePhrase,
  emptySchedule,
  exportBillsCsv,
  exportBillsJson,
  formatEnteredUsd,
  listBills,
  loadBills,
  markBillPaid,
  monthlyBillBrief,
  saveBills,
  summarizeBills,
  updateBill,
  visibleBillHouses,
  type BillCadence,
  type BillCategory,
  type BillHouseId,
  type BillRefusal,
  type BillSchedule,
  type BillStatus,
  type RecurringBill,
} from '../lib/recurring-bills';

export type RecurringBillsDeskProps = {
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="recurring-bills-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="recurring-bills-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="recurring-bills-desk"] button,
[data-bot="recurring-bills-desk"] input,
[data-bot="recurring-bills-desk"] select,
[data-bot="recurring-bills-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="recurring-bills-desk"] *,
  [data-bot="recurring-bills-desk"] *::before,
  [data-bot="recurring-bills-desk"] *::after {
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
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)] outline-none';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

type HouseFilter = BillHouseId | 'all';
type CadenceFilter = BillCadence | 'all';
type StatusFilter = BillStatus | 'all';
type PayFilter = 'all' | 'autopay' | 'manual';

type Draft = {
  id: string | null;
  templateId: string | null;
  house: BillHouseId;
  title: string;
  category: BillCategory;
  cadence: BillCadence;
  dueDay: string;
  dueMonth: string;
  autopay: boolean;
  amountUsd: string;
  lastPaidIso: string;
  notes: string;
};

function blankDraft(hideLindon: boolean): Draft {
  return {
    id: null,
    templateId: null,
    house: visibleBillHouses(hideLindon)[0] ?? 'river',
    title: '',
    category: 'utility',
    cadence: 'monthly',
    dueDay: '15',
    dueMonth: '',
    autopay: false,
    amountUsd: '',
    lastPaidIso: '',
    notes: '',
  };
}

function readInitial(hideLindon: boolean): BillSchedule {
  if (typeof window === 'undefined') return emptySchedule();
  return loadBills(window.localStorage, { hideLindon });
}

function refusalCopy(reason: BillRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'amenity') return 'That bill does not match this house.';
  if (reason === 'money') return 'Enter a whole dollar amount, or leave the field blank.';
  if (reason === 'date') return 'Use a real due day, a real month, and a payment date on or before today.';
  if (reason === 'not_found') return 'That bill is no longer on the list.';
  return 'Check the bill and try again.';
}

function statusTone(status: BillStatus): string {
  if (status === 'overdue') return 'text-[var(--uml-danger)]';
  if (status === 'due_7d') return 'text-[var(--uml-gold)]';
  if (status === 'due_30d') return 'text-[var(--uml-glacier)]';
  if (status === 'paid_cycle') return 'text-[var(--uml-success)]';
  return 'text-[var(--uml-muted)]';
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

function draftFromBill(bill: RecurringBill): Draft {
  return {
    id: bill.id,
    templateId: bill.templateId,
    house: bill.house,
    title: bill.title,
    category: bill.category,
    cadence: bill.cadence,
    dueDay: String(bill.dueDay),
    dueMonth: bill.dueMonth == null ? '' : String(bill.dueMonth),
    autopay: bill.autopay,
    amountUsd: bill.amountUsd == null ? '' : String(bill.amountUsd),
    lastPaidIso: bill.lastPaidIso ?? '',
    notes: bill.notes,
  };
}

export function RecurringBillsDesk({ hideLindon = false, todayIso }: RecurringBillsDeskProps) {
  const [state, setState] = useState<BillSchedule>(() => readInitial(hideLindon));
  const [house, setHouse] = useState<HouseFilter>('all');
  const [cadenceFilter, setCadenceFilter] = useState<CadenceFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [payFilter, setPayFilter] = useState<PayFilter>('all');
  const [draft, setDraft] = useState<Draft>(() => blankDraft(hideLindon));
  const [notice, setNotice] = useState('');
  const briefRef = useRef<HTMLTextAreaElement | null>(null);
  const hideRef = useRef(hideLindon);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const autopay: boolean | 'all' = payFilter === 'autopay' ? true : payFilter === 'manual' ? false : 'all';
  const scope = useMemo(
    () => ({ hideLindon, todayIso, house: activeHouse }),
    [hideLindon, todayIso, activeHouse],
  );
  const listFilter = useMemo(
    () => ({ ...scope, cadence: cadenceFilter, status: statusFilter, autopay }),
    [scope, cadenceFilter, statusFilter, autopay],
  );
  const summary = useMemo(() => summarizeBills(state, scope), [state, scope]);
  const bills = useMemo(() => listBills(state, listFilter), [state, listFilter]);
  const runway = useMemo(() => billRunway(state, scope), [state, scope]);
  const brief = useMemo(() => monthlyBillBrief(state, listFilter), [state, listFilter]);
  const templates = useMemo(() => billTemplates({ hideLindon, house: activeHouse }), [hideLindon, activeHouse]);
  const templateHouses: BillHouseId[] = activeHouse === 'all' ? visibleBillHouses(hideLindon) : [activeHouse];
  const formHouses = visibleBillHouses(hideLindon);
  const formHouse = formHouses.includes(draft.house) ? draft.house : (formHouses[0] ?? 'river');

  useEffect(() => {
    if (hideLindon && house === 'lindon') setHouse('all');
  }, [hideLindon, house]);

  useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    setState(readInitial(hideLindon));
    setHouse('all');
    setCadenceFilter('all');
    setStatusFilter('all');
    setPayFilter('all');
    setDraft(blankDraft(hideLindon));
    setNotice('');
  }, [hideLindon]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    saveBills(window.localStorage, state, { hideLindon });
  }, [state, hideLindon]);

  function onTemplate(id: string) {
    const result = applyBillTemplate(state, id, { hideLindon, todayIso });
    if (!result.ok) {
      setNotice(refusalCopy(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Starter added. The amount stays blank until you enter it.');
  }

  function onPaid(id: string) {
    const result = markBillPaid(state, id, { hideLindon, todayIso });
    if (!result.ok) {
      setNotice(refusalCopy(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Marked paid today.');
  }

  function onEdit(bill: RecurringBill) {
    setDraft(draftFromBill(bill));
    setNotice('Editing this bill. Leave the amount blank to keep it unpriced.');
  }

  function onDelete(id: string) {
    const result = deleteBill(state, id, { hideLindon });
    if (!result.ok) {
      setNotice(refusalCopy(result.reason));
      return;
    }
    if (draft.id === id) setDraft(blankDraft(hideLindon));
    setState(result.state);
    setNotice('Bill removed.');
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = {
      house: formHouse,
      title: draft.title,
      category: draft.category,
      cadence: draft.cadence,
      dueDay: draft.dueDay,
      dueMonth: draft.cadence === 'monthly' ? null : draft.dueMonth,
      autopay: draft.autopay,
      amountUsd: draft.amountUsd,
      lastPaidIso: draft.lastPaidIso,
      notes: draft.notes,
      templateId: draft.templateId,
    };
    const result = draft.id
      ? updateBill(state, draft.id, input, { hideLindon, todayIso })
      : addBill(state, input, { hideLindon, todayIso });
    if (!result.ok) {
      setNotice(refusalCopy(result.reason));
      return;
    }
    const edited = draft.id != null;
    setState(result.state);
    setDraft(blankDraft(hideLindon));
    setNotice(edited ? 'Bill updated.' : 'Bill added. The amount stays blank until you enter it.');
  }

  async function copyBrief() {
    const text = briefRef.current?.value ?? brief;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setNotice('Copied the monthly bill check-off brief.');
    } catch {
      briefRef.current?.focus();
      briefRef.current?.select();
      setNotice('Clipboard was blocked. The brief is selected in the box.');
    }
  }

  function exportCsv() {
    download('uml-recurring-bills.csv', 'text/csv;charset=utf-8', exportBillsCsv(state, listFilter));
    setNotice('Exported the bill CSV for this view.');
  }

  function exportJson() {
    download('uml-recurring-bills.json', 'application/json', exportBillsJson(state, listFilter));
    setNotice('Exported the bill JSON for this view.');
  }

  return (
    <section
      data-bot="recurring-bills-desk"
      data-themes="alpine-pine fresh-snow"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={summary.todayIso}
      data-bills={summary.billCount}
      data-unpriced={summary.unpricedCount}
      data-overdue={summary.overdueCount}
      data-due-7={summary.dueWithin7Count}
      className="rounded-3xl p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Owner monthly utilities, property tax, and recurring bills"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Alpine Pine · Fresh Snow</p>
          <h2 className="mt-1 flex items-center gap-2 font-display text-3xl text-[var(--uml-ink)]">
            <CalendarClock className="h-7 w-7 text-[var(--uml-gold)]" aria-hidden="true" />
            Utilities and recurring bills
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">
            {hideLindon
              ? 'Monthly utilities, property tax, and recurring bills for the River House and the Ranch House.'
              : 'Monthly utilities, property tax, and recurring bills for the River House, the Ranch House, and the Lindon House.'}{' '}
            {BILLS_DISCLAIMER}
          </p>
        </div>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3" data-bot="recurring-summary" aria-label="Bill summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="recurring-monthly" data-priced={summary.pricedCount}>
          <p className="uml-num font-display text-3xl text-[var(--uml-ink)]">{formatEnteredUsd(summary.monthlyEquivalentUsd)}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Monthly equivalent entered</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="recurring-unpriced" data-count={summary.unpricedCount}>
          <p className="uml-num font-display text-3xl text-[var(--uml-gold)]">{summary.unpricedCount}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unpriced bills</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="recurring-overdue" data-count={summary.overdueCount}>
          <p className="uml-num font-display text-3xl text-[var(--uml-danger)]">{summary.overdueCount}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="recurring-due-7" data-count={summary.dueWithin7Count}>
          <p className="uml-num font-display text-3xl text-[var(--uml-gold)]">{summary.dueWithin7Count}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due within 7 days</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="recurring-autopay-count" data-count={summary.autopayCount}>
          <p className="uml-num font-display text-3xl text-[var(--uml-ink)]">{summary.autopayCount}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Autopay</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="recurring-manual-count" data-count={summary.manualCount}>
          <p className="uml-num font-display text-3xl text-[var(--uml-ink)]">{summary.manualCount}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Manual</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="recurring-house-counts">
        {summary.houses.map((id) => `${HOUSE_LABEL[id]} ${summary.byHouse[id] ?? 0}`).join(' · ') || 'No houses in this view.'} As of {summary.todayIso}.
      </p>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
        <button type="button" data-bot="recurring-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
          All houses
        </button>
        {visibleBillHouses(hideLindon).map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`recurring-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Cadence">
        <button type="button" data-bot="recurring-cadence-all" aria-pressed={cadenceFilter === 'all'} className={cadenceFilter === 'all' ? chipOn : chipIdle} onClick={() => setCadenceFilter('all')}>
          All cadences
        </button>
        {BILL_CADENCES.map((cadence) => (
          <button
            key={cadence}
            type="button"
            data-bot={`recurring-cadence-${cadence}`}
            aria-pressed={cadenceFilter === cadence}
            className={cadenceFilter === cadence ? chipOn : chipIdle}
            onClick={() => setCadenceFilter((current) => (current === cadence ? 'all' : cadence))}
          >
            {CADENCE_LABEL[cadence]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Status">
        <button type="button" data-bot="recurring-status-all" aria-pressed={statusFilter === 'all'} className={statusFilter === 'all' ? chipOn : chipIdle} onClick={() => setStatusFilter('all')}>
          All statuses
        </button>
        {BILL_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            data-bot={`recurring-status-${status}`}
            data-count={summary.byStatus[status]}
            aria-pressed={statusFilter === status}
            className={statusFilter === status ? chipOn : chipIdle}
            onClick={() => setStatusFilter((current) => (current === status ? 'all' : status))}
          >
            {STATUS_LABEL[status]} {summary.byStatus[status]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Autopay">
        <button type="button" data-bot="recurring-pay-all" aria-pressed={payFilter === 'all'} className={payFilter === 'all' ? chipOn : chipIdle} onClick={() => setPayFilter('all')}>
          Autopay and manual
        </button>
        <button type="button" data-bot="recurring-pay-autopay" aria-pressed={payFilter === 'autopay'} className={payFilter === 'autopay' ? chipOn : chipIdle} onClick={() => setPayFilter('autopay')}>
          Autopay
        </button>
        <button type="button" data-bot="recurring-pay-manual" aria-pressed={payFilter === 'manual'} className={payFilter === 'manual' ? chipOn : chipIdle} onClick={() => setPayFilter('manual')}>
          Manual
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot="recurring-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy monthly check-off
        </button>
        <button type="button" data-bot="recurring-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          CSV
        </button>
        <button type="button" data-bot="recurring-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          JSON
        </button>
      </div>

      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="recurring-notice">
          {notice}
        </p>
      ) : null}

      <textarea
        ref={briefRef}
        readOnly
        rows={8}
        value={brief}
        aria-label="Monthly bill check-off brief"
        data-bot="recurring-brief"
        className="mt-4 max-h-64 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 text-sm leading-6 text-[var(--uml-ink)]"
      />

      <div className="mt-6" data-bot="recurring-runway" data-count={runway.length}>
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">30-day runway</h3>
        <p className="mt-1 text-sm text-[var(--uml-muted)]">Overdue bills and bills due within 30 days. Paid and later dates stay off this strip.</p>
        {runway.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="recurring-runway-empty">
            Nothing is overdue or due in the next 30 days.
          </p>
        ) : (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {runway.map((bill) => (
              <article key={bill.id} data-bot="recurring-runway-bill" data-id={bill.id} data-status={bill.status} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">{HOUSE_LABEL[bill.house]}</p>
                <h4 className="mt-1 font-display text-xl text-[var(--uml-ink)]">{bill.title}</h4>
                <p className={`mt-1 text-sm ${statusTone(bill.status)}`}>{duePhrase(bill.status, bill.daysUntilDue)}</p>
                <p className="text-sm text-[var(--uml-muted)]">{bill.focusDueIso} · {bill.autopay ? 'Autopay' : 'Manual'} · {formatEnteredUsd(bill.amountUsd)}</p>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6" data-bot="recurring-template-list">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">House starters</h3>
        <p className="mt-1 text-sm text-[var(--uml-muted)]" data-bot="recurring-template-note">
          Starters add the bill, not a price. Dollars stay blank until you enter them.
        </p>
        {templateHouses.map((id) => {
          const rows = templates.filter((template) => template.house === id);
          if (rows.length === 0) return null;
          return (
            <div key={id} className="mt-4" data-bot={`recurring-templates-${id}`}>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">{HOUSE_LABEL[id]}</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {rows.map((template) => (
                  <button
                    key={template.id}
                    type="button"
                    data-bot={`recurring-template-${template.id}`}
                    data-grounds={template.grounds}
                    className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3 text-left"
                    onClick={() => onTemplate(template.id)}
                  >
                    <span className="block text-sm text-[var(--uml-ink)]">{template.title}</span>
                    <span className="mt-1 block text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                      {CATEGORY_LABEL[template.category]} · {CADENCE_LABEL[template.cadence]}
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-[var(--uml-muted)]">{template.cadenceNote}</span>
                    <span className="mt-1 block text-xs text-[var(--uml-gold)]">{template.grounds}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 space-y-3" data-bot="recurring-bill-list" data-count={bills.length}>
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Bills</h3>
        {bills.length === 0 ? (
          <p className="text-sm text-[var(--uml-muted)]" data-bot="recurring-empty">
            {summary.billCount === 0
              ? 'No bills yet. Add one, or start from a house template. Amounts stay blank until you enter them.'
              : 'No bills match these filters.'}
          </p>
        ) : (
          bills.map((bill) => (
            <article
              key={bill.id}
              data-bot="recurring-bill"
              data-id={bill.id}
              data-house={bill.house}
              data-status={bill.status}
              data-autopay={bill.autopay ? 'yes' : 'no'}
              data-priced={bill.amountUsd == null ? 'no' : 'yes'}
              className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
            >
              <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">
                {HOUSE_LABEL[bill.house]} · {CATEGORY_LABEL[bill.category]}
              </p>
              <h4 className="mt-1 font-display text-2xl text-[var(--uml-ink)]">{bill.title}</h4>
              <p className={`mt-1 text-sm ${statusTone(bill.status)}`}>{duePhrase(bill.status, bill.daysUntilDue)}</p>
              <p className="mt-1 text-sm text-[var(--uml-ink)]">
                {CADENCE_LABEL[bill.cadence]} · Due day {bill.dueDay}
                {bill.dueMonth == null ? '' : ` · ${MONTHS[bill.dueMonth - 1]}`}
                {' · '}
                {bill.autopay ? 'Autopay' : 'Manual'}
              </p>
              <p className="text-sm text-[var(--uml-ink)]">Focus {bill.focusDueIso}</p>
              <p className="text-sm text-[var(--uml-ink)]">Amount {formatEnteredUsd(bill.amountUsd)}</p>
              <p className="text-sm text-[var(--uml-muted)]">Last paid {bill.lastPaidIso ?? 'not recorded'}</p>
              {bill.notes ? <p className="mt-2 text-sm text-[var(--uml-muted)]">{bill.notes}</p> : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" data-bot={`recurring-paid-${bill.id}`} className={chipOn} onClick={() => onPaid(bill.id)}>
                  Mark paid today
                </button>
                <button type="button" data-bot={`recurring-edit-${bill.id}`} className={chipIdle} onClick={() => onEdit(bill)}>
                  Edit
                </button>
                <button type="button" data-bot={`recurring-delete-${bill.id}`} className={chipIdle} onClick={() => onDelete(bill.id)}>
                  Remove
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      <form data-bot="recurring-form" className="mt-6 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4" onSubmit={onSubmit}>
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">{draft.id ? 'Edit bill' : 'Add a bill'}</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="recurring-house">
            House
            <select
              id="recurring-house"
              data-bot="recurring-field-house"
              value={formHouse}
              className={field}
              onChange={(event) => setDraft({ ...draft, house: event.target.value as BillHouseId })}
            >
              {formHouses.map((id) => (
                <option key={id} value={id}>
                  {HOUSE_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="recurring-title">
            Title
            <input id="recurring-title" data-bot="recurring-field-title" value={draft.title} maxLength={80} autoComplete="off" className={field} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="recurring-category">
            Category
            <select id="recurring-category" data-bot="recurring-field-category" value={draft.category} className={field} onChange={(event) => setDraft({ ...draft, category: event.target.value as BillCategory })}>
              {BILL_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY_LABEL[category]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="recurring-cadence">
            Cadence
            <select id="recurring-cadence" data-bot="recurring-field-cadence" value={draft.cadence} className={field} onChange={(event) => setDraft({ ...draft, cadence: event.target.value as BillCadence })}>
              {BILL_CADENCES.map((cadence) => (
                <option key={cadence} value={cadence}>
                  {CADENCE_LABEL[cadence]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="recurring-due-day">
            Due day
            <input id="recurring-due-day" data-bot="recurring-field-due-day" value={draft.dueDay} inputMode="numeric" autoComplete="off" className={field} onChange={(event) => setDraft({ ...draft, dueDay: event.target.value })} />
          </label>
          {draft.cadence === 'monthly' ? null : (
            <label className="block text-xs text-[var(--uml-muted)]" htmlFor="recurring-due-month">
              Due month
              <select id="recurring-due-month" data-bot="recurring-field-due-month" value={draft.dueMonth} className={field} onChange={(event) => setDraft({ ...draft, dueMonth: event.target.value })}>
                <option value="">January anchor if blank</option>
                {MONTHS.map((label, index) => (
                  <option key={label} value={String(index + 1)}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="recurring-amount">
            Amount, whole dollars
            <input id="recurring-amount" data-bot="recurring-field-amount" value={draft.amountUsd} inputMode="numeric" placeholder="Leave blank until you have a figure" autoComplete="off" className={field} onChange={(event) => setDraft({ ...draft, amountUsd: event.target.value })} />
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="recurring-paid">
            Last paid
            <input id="recurring-paid" data-bot="recurring-field-paid" type="date" value={draft.lastPaidIso} className={field} onChange={(event) => setDraft({ ...draft, lastPaidIso: event.target.value })} />
          </label>
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm text-[var(--uml-ink)]" htmlFor="recurring-autopay">
          <input
            id="recurring-autopay"
            data-bot="recurring-field-autopay"
            type="checkbox"
            checked={draft.autopay}
            onChange={(event) => setDraft({ ...draft, autopay: event.target.checked })}
          />
          Autopay
        </label>
        <label className="mt-3 block text-xs text-[var(--uml-muted)]" htmlFor="recurring-notes">
          Notes
          <textarea id="recurring-notes" data-bot="recurring-field-notes" value={draft.notes} rows={3} maxLength={400} autoComplete="off" className={field} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="submit" data-bot="recurring-save" className={chipOn}>
            {draft.id ? 'Save bill' : 'Add bill'}
          </button>
          {draft.id ? (
            <button
              type="button"
              data-bot="recurring-cancel"
              className={chipIdle}
              onClick={() => {
                setDraft(blankDraft(hideLindon));
                setNotice('Edit cleared.');
              }}
            >
              Cancel
            </button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
