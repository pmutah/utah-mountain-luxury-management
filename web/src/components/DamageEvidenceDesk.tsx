/**
 * Side 1 owner desk for property damage, resolution, and insurance evidence.
 *
 * Alpine Pine and Fresh Snow both read `--uml-*` tokens. The case list starts empty.
 * A partner session passes `hideLindon` and never sees Lindon cases.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Copy, Download, Trash2 } from 'lucide-react';
import { currentDayIso } from '../lib/months';
import {
  CHANNEL_LABEL,
  DAMAGE_CHANNELS,
  DAMAGE_STATUSES,
  EVIDENCE_STEP_HINT,
  EVIDENCE_STEP_LABEL,
  EVIDENCE_STEPS,
  HOUSE_PILL,
  STATUS_LABEL,
  calmGuestNote,
  categoriesForHouse,
  categoryLabel,
  damageDeskLead,
  damageEvidenceCsv,
  damageEvidenceJson,
  damageRefusalMessage,
  deleteDamageCase,
  emptyDamageLog,
  factualEvidencePacket,
  isIsoDate,
  loadDamageLog,
  presentDamageDesk,
  quoteLabel,
  saveDamageLog,
  setEvidenceCheck,
  upsertDamageCase,
  visibleDamageHouses,
  type DamageCase,
  type DamageCategoryId,
  type DamageChannelId,
  type DamageHouseId,
  type DamageLog,
  type DamageStatusId,
  type EvidenceStepId,
  type FilingUrgency,
} from '../lib/damage-evidence';

export type DamageEvidenceDeskProps = {
  hideLindon?: boolean;
  todayIso?: string;
};

type HouseFilter = DamageHouseId | 'all';
type StatusFilter = DamageStatusId | 'all';
type CopyKind = 'packet' | 'note';

type FormState = {
  id: string;
  house: DamageHouseId;
  category: DamageCategoryId;
  channel: DamageChannelId;
  status: DamageStatusId;
  title: string;
  notes: string;
  guestLabel: string;
  openedOn: string;
  nextCheckInOn: string;
  estimate: string;
};

const DESK_CSS = `
[data-bot="damage-evidence-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-bg);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="damage-evidence-desk"] button,
[data-bot="damage-evidence-desk"] input,
[data-bot="damage-evidence-desk"] select,
[data-bot="damage-evidence-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
[data-bot="damage-evidence-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="damage-evidence-desk"] *,
  [data-bot="damage-evidence-desk"] *::before,
  [data-bot="damage-evidence-desk"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipIdle =
  'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn =
  'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const field =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)] outline-none';

function blankForm(house: DamageHouseId, today: string): FormState {
  return {
    id: '',
    house,
    category: 'interior_furnishings',
    channel: 'direct',
    status: 'documenting',
    title: '',
    notes: '',
    guestLabel: '',
    openedOn: today,
    nextCheckInOn: '',
    estimate: '',
  };
}

function toForm(item: DamageCase): FormState {
  return {
    id: item.id,
    house: item.house,
    category: item.category,
    channel: item.channel,
    status: item.status,
    title: item.title,
    notes: item.notes,
    guestLabel: item.guestLabel,
    openedOn: item.openedOn,
    nextCheckInOn: item.nextCheckInOn ?? '',
    estimate: item.estimatedRepairUsd == null ? '' : String(item.estimatedRepairUsd),
  };
}

function readInitial(hideLindon: boolean): DamageLog {
  if (typeof window === 'undefined') return emptyDamageLog();
  return loadDamageLog(window.localStorage, { hideLindon });
}

function download(filename: string, mime: string, body: string) {
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function urgencyClass(urgency: FilingUrgency): string {
  if (urgency === 'before_next_check_in') return 'text-[var(--uml-gold)]';
  if (urgency === 'check_window') return 'text-[var(--uml-ink)]';
  return 'text-[var(--uml-muted)]';
}

export function DamageEvidenceDesk({ hideLindon = false, todayIso }: DamageEvidenceDeskProps) {
  const today = todayIso && isIsoDate(todayIso) ? todayIso : currentDayIso();
  const [log, setLog] = useState<DamageLog>(() => readInitial(hideLindon));
  const [houseFilter, setHouseFilter] = useState<HouseFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [form, setForm] = useState<FormState>(() => blankForm('river', today));
  const [activeId, setActiveId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const hideRef = useRef(hideLindon);
  const packetRef = useRef<HTMLTextAreaElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const pendingSelect = useRef<CopyKind | null>(null);

  const houses = visibleDamageHouses(hideLindon);
  const activeHouse: HouseFilter = hideLindon && houseFilter === 'lindon' ? 'all' : houseFilter;
  const deskHouse = houses.includes(form.house) ? form.house : (houses[0] ?? 'river');
  const categoryChoices = categoriesForHouse(deskHouse);
  const deskCategory = categoryChoices.includes(form.category) ? form.category : (categoryChoices[0] ?? 'interior_furnishings');
  const query = useMemo(
    () => ({ hideLindon, house: activeHouse, status: statusFilter, todayIso: today }),
    [hideLindon, activeHouse, statusFilter, today],
  );
  const desk = useMemo(() => presentDamageDesk(log, query), [log, query]);
  const packetText = useMemo(() => {
    if (!activeId) return '';
    const result = factualEvidencePacket(log, activeId, { hideLindon, todayIso: today });
    return result.ok ? result.text : '';
  }, [log, activeId, hideLindon, today]);
  const noteText = useMemo(() => {
    if (!activeId) return '';
    const result = calmGuestNote(log, activeId, { hideLindon, todayIso: today });
    return result.ok ? result.text : '';
  }, [log, activeId, hideLindon, today]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (hideRef.current !== hideLindon) {
      hideRef.current = hideLindon;
      setHouseFilter('all');
      setStatusFilter('all');
      setActiveId(null);
      setForm(blankForm('river', today));
      setLog(readInitial(hideLindon));
      return;
    }
    saveDamageLog(window.localStorage, log, { hideLindon });
  }, [log, hideLindon, today]);

  useEffect(() => {
    const which = pendingSelect.current;
    if (!which) return;
    pendingSelect.current = null;
    const node = which === 'packet' ? packetRef.current : noteRef.current;
    node?.focus();
    node?.select();
  }, [packetText, noteText, notice]);

  function edit(item: DamageCase) {
    setForm(toForm(item));
    setActiveId(item.id);
    setNotice('');
  }

  function toggle(id: string, step: EvidenceStepId, on: boolean) {
    const result = setEvidenceCheck(log, id, step, on, { hideLindon });
    if (!result.ok) {
      setNotice(damageRefusalMessage(result.reason));
      return;
    }
    setNotice('');
    setLog(result.log);
  }

  function remove(id: string) {
    const result = deleteDamageCase(log, id, { hideLindon });
    if (!result.ok) {
      setNotice(damageRefusalMessage(result.reason));
      return;
    }
    setLog(result.log);
    if (form.id === id) setForm(blankForm(deskHouse, today));
    if (activeId === id) setActiveId(null);
    setNotice('Case removed.');
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = upsertDamageCase(
      log,
      {
        id: form.id || undefined,
        house: deskHouse,
        category: deskCategory,
        channel: form.channel,
        status: form.status,
        title: form.title,
        notes: form.notes,
        guestLabel: form.guestLabel,
        openedOn: form.openedOn,
        nextCheckInOn: form.nextCheckInOn,
        estimatedRepairUsd: form.estimate,
      },
      { hideLindon, todayIso: today },
    );
    if (!result.ok) {
      setNotice(damageRefusalMessage(result.reason));
      return;
    }
    setLog(result.log);
    setForm(toForm(result.item));
    setActiveId(result.item.id);
    setNotice(form.id ? 'Case updated.' : 'Case added.');
  }

  async function copyCase(id: string, kind: CopyKind) {
    const result =
      kind === 'packet'
        ? factualEvidencePacket(log, id, { hideLindon, todayIso: today })
        : calmGuestNote(log, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(result.reason === 'missing' ? 'Add a case, then copy the packet.' : damageRefusalMessage(result.reason));
      return;
    }
    setActiveId(id);
    const node = kind === 'packet' ? packetRef.current : noteRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(result.text);
      setNotice(kind === 'packet' ? 'Copied the factual evidence packet.' : 'Copied the calm guest note.');
    } catch {
      pendingSelect.current = kind;
      if (node) {
        node.focus();
        node.select();
      }
      setNotice('Clipboard was blocked. The text is selected in the box.');
    }
  }

  function exportCsv() {
    download(`uml-damage-evidence-${today}.csv`, 'text/csv;charset=utf-8', damageEvidenceCsv(log, query));
    setNotice('Exported the evidence CSV for this view.');
  }

  function exportJson() {
    download(`uml-damage-evidence-${today}.json`, 'application/json', damageEvidenceJson(log, query));
    setNotice('Exported the evidence JSON for this view.');
  }

  const quoteStat = desk.totals.recordedUsd == null ? 'Quote pending' : quoteLabel(desk.totals.recordedUsd);

  return (
    <section
      data-bot="damage-evidence-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={today}
      className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Damage evidence desk"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner operations</p>
          <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)]">Damage, resolution, and insurance evidence</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{damageDeskLead(hideLindon)}</p>
        </div>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat id="cases" label="Cases" value={String(desk.totals.cases)} />
        <Stat id="documenting" label={STATUS_LABEL.documenting} value={String(desk.totals.documenting)} />
        <Stat id="awaiting_quote" label={STATUS_LABEL.awaiting_quote} value={String(desk.totals.awaiting_quote)} />
        <Stat id="submitted" label={STATUS_LABEL.submitted} value={String(desk.totals.submitted)} />
        <Stat id="resolved" label={STATUS_LABEL.resolved} value={String(desk.totals.resolved)} />
        <Stat id="quotes" label="Recorded quotes" value={quoteStat} />
      </div>

      {desk.totals.beforeNextCheckIn > 0 ? (
        <p data-bot="damage-urgency" className="mt-4 flex items-start gap-2 text-sm text-[var(--uml-gold)]" role="status">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {desk.totals.beforeNextCheckIn} open {desk.totals.beforeNextCheckIn === 1 ? 'case has' : 'cases have'} a next
            check-in entered. Check the platform claim window promptly before that guest arrives.
          </span>
        </p>
      ) : (
        <p data-bot="damage-urgency-clear" className="mt-4 text-sm text-[var(--uml-muted)]">
          No open platform case has an upcoming check-in entered.
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
        <button
          type="button"
          data-bot="damage-house-all"
          aria-pressed={activeHouse === 'all'}
          className={activeHouse === 'all' ? chipOn : chipIdle}
          onClick={() => setHouseFilter('all')}
        >
          All
        </button>
        {houses.map((house) => (
          <button
            key={house}
            type="button"
            data-bot={`damage-house-${house}`}
            aria-pressed={activeHouse === house}
            className={activeHouse === house ? chipOn : chipIdle}
            onClick={() => setHouseFilter(house)}
          >
            {HOUSE_PILL[house]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Status">
        <button
          type="button"
          data-bot="damage-status-all"
          aria-pressed={statusFilter === 'all'}
          className={statusFilter === 'all' ? chipOn : chipIdle}
          onClick={() => setStatusFilter('all')}
        >
          All
        </button>
        {DAMAGE_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            data-bot={`damage-status-${status}`}
            aria-pressed={statusFilter === status}
            className={statusFilter === status ? chipOn : chipIdle}
            onClick={() => setStatusFilter(status)}
          >
            {STATUS_LABEL[status]}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot="damage-copy-packet" className={chipOn} onClick={() => void copyCase(activeId ?? '', 'packet')}>
          <Copy className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
          Copy Factual Evidence Packet
        </button>
        <button type="button" data-bot="damage-copy-note" className={chipIdle} onClick={() => void copyCase(activeId ?? '', 'note')}>
          <Copy className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
          Copy Calm Guest Note
        </button>
        <button type="button" data-bot="damage-export-csv" className={chipIdle} onClick={exportCsv}>
          <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
          CSV
        </button>
        <button type="button" data-bot="damage-export-json" className={chipIdle} onClick={exportJson}>
          <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
          JSON
        </button>
      </div>

      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="damage-notice">
          {notice}
        </p>
      ) : null}

      <div className="mt-6 space-y-3" data-bot="damage-list">
        {desk.cases.length === 0 ? (
          <p data-bot="damage-empty" className="text-sm text-[var(--uml-muted)]">
            No damage cases yet. Add one only after you have seen it. Nothing here is prefilled.
          </p>
        ) : (
          desk.cases.map((item) => (
            <article
              key={item.id}
              data-bot={`damage-case-${item.id}`}
              data-house={item.house}
              data-status={item.status}
              data-score={item.score}
              data-selected={activeId === item.id ? 'yes' : 'no'}
              className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <button type="button" className="text-left" data-bot={`damage-open-${item.id}`} onClick={() => edit(item)}>
                  <h3 className="font-display text-2xl text-[var(--uml-ink)]">{item.title}</h3>
                  <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                    {item.pill} · {item.categoryText} · {item.channelText} · {item.statusText}
                  </p>
                </button>
                <div className="text-right">
                  <p className="font-display text-2xl text-[var(--uml-ink)]" data-bot={`damage-quote-${item.id}`}>
                    {item.quote}
                  </p>
                  <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
                    Evidence {item.score} of {EVIDENCE_STEPS.length}
                  </p>
                </div>
              </div>
              <p className={`mt-3 text-sm leading-6 ${urgencyClass(item.urgency)}`} data-urgency={item.urgency}>
                {item.guidance}
              </p>
              <fieldset className="mt-4 grid gap-3 sm:grid-cols-2">
                <legend className="sr-only">Evidence on file</legend>
                {EVIDENCE_STEPS.map((step) => (
                  <label key={step} className="flex items-start gap-2 text-sm text-[var(--uml-ink)]">
                    <input
                      type="checkbox"
                      className="mt-1 accent-[var(--uml-gold)]"
                      data-bot={`damage-check-${item.id}-${step}`}
                      checked={item.checks[step]}
                      onChange={(event) => toggle(item.id, step, event.target.checked)}
                    />
                    <span>
                      <span className="block">{EVIDENCE_STEP_LABEL[step]}</span>
                      <span className="block text-xs text-[var(--uml-muted)]">{EVIDENCE_STEP_HINT[step]}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className={chipIdle} onClick={() => edit(item)}>
                  Edit
                </button>
                <button type="button" data-bot={`damage-delete-${item.id}`} className={chipIdle} onClick={() => remove(item.id)}>
                  <Trash2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      <form data-bot="damage-form" className="mt-6 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4" onSubmit={onSubmit} autoComplete="off">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">{form.id ? 'Edit case' : 'Add case'}</h3>
        <p className="mt-1 text-sm text-[var(--uml-muted)]">Describe only what you saw. Leave the quote blank until a written estimate is in.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2" htmlFor="damage-title">
            What you saw
            <input
              id="damage-title"
              data-bot="damage-title"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              className={`${field} normal-case tracking-normal`}
              maxLength={140}
              required
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="damage-house">
            House
            <select
              id="damage-house"
              data-bot="damage-house"
              value={deskHouse}
              onChange={(event) => {
                const house = houses.find((item) => item === event.target.value);
                if (!house) return;
                setForm((current) => ({ ...current, house, category: categoriesForHouse(house).includes(current.category) ? current.category : 'interior_furnishings' }));
              }}
              className={`${field} normal-case tracking-normal`}
            >
              {houses.map((house) => (
                <option key={house} value={house}>
                  {HOUSE_PILL[house]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="damage-category">
            Category
            <select
              id="damage-category"
              data-bot="damage-category"
              value={deskCategory}
              onChange={(event) => {
                const category = categoryChoices.find((item) => item === event.target.value);
                if (!category) return;
                setForm((current) => ({ ...current, category }));
              }}
              className={`${field} normal-case tracking-normal`}
            >
              {categoryChoices.map((category) => (
                <option key={category} value={category}>
                  {categoryLabel(deskHouse, category)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="damage-channel">
            Channel
            <select
              id="damage-channel"
              data-bot="damage-channel"
              value={form.channel}
              onChange={(event) => {
                const channel = DAMAGE_CHANNELS.find((item) => item === event.target.value);
                if (!channel) return;
                setForm((current) => ({ ...current, channel }));
              }}
              className={`${field} normal-case tracking-normal`}
            >
              {DAMAGE_CHANNELS.map((channel) => (
                <option key={channel} value={channel}>
                  {CHANNEL_LABEL[channel]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="damage-status">
            Status
            <select
              id="damage-status"
              data-bot="damage-status"
              value={form.status}
              onChange={(event) => {
                const status = DAMAGE_STATUSES.find((item) => item === event.target.value);
                if (!status) return;
                setForm((current) => ({ ...current, status }));
              }}
              className={`${field} normal-case tracking-normal`}
            >
              {DAMAGE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABEL[status]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="damage-opened">
            Opened
            <input
              id="damage-opened"
              data-bot="damage-opened"
              type="date"
              value={form.openedOn}
              onChange={(event) => setForm((current) => ({ ...current, openedOn: event.target.value }))}
              className={`${field} normal-case tracking-normal`}
              required
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="damage-checkin">
            Next check-in
            <input
              id="damage-checkin"
              data-bot="damage-checkin"
              type="date"
              value={form.nextCheckInOn}
              onChange={(event) => setForm((current) => ({ ...current, nextCheckInOn: event.target.value }))}
              className={`${field} normal-case tracking-normal`}
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="damage-estimate">
            Repair quote, whole dollars
            <input
              id="damage-estimate"
              data-bot="damage-estimate"
              value={form.estimate}
              onChange={(event) => setForm((current) => ({ ...current, estimate: event.target.value }))}
              className={`${field} normal-case tracking-normal`}
              inputMode="numeric"
              placeholder="Leave blank until you have a quote"
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="damage-guest">
            Guest label
            <input
              id="damage-guest"
              data-bot="damage-guest"
              value={form.guestLabel}
              onChange={(event) => setForm((current) => ({ ...current, guestLabel: event.target.value }))}
              className={`${field} normal-case tracking-normal`}
              maxLength={80}
              placeholder="Only if you already have the name"
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2" htmlFor="damage-notes">
            Notes
            <textarea
              id="damage-notes"
              data-bot="damage-notes"
              value={form.notes}
              onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
              className={`${field} min-h-24 normal-case tracking-normal`}
              maxLength={1200}
            />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="submit" data-bot="damage-save" className={chipOn}>
            {form.id ? 'Save case' : 'Add case'}
          </button>
          <button type="button" data-bot="damage-clear" className={chipIdle} onClick={() => setForm(blankForm(deskHouse, today))}>
            Clear
          </button>
          {form.id ? (
            <button type="button" data-bot="damage-delete" className={chipIdle} onClick={() => remove(form.id)}>
              Delete
            </button>
          ) : null}
        </div>
      </form>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="damage-packet">
          Factual evidence packet
          <textarea
            id="damage-packet"
            data-bot="damage-packet"
            ref={packetRef}
            readOnly
            value={packetText}
            onFocus={(event) => event.currentTarget.select()}
            className={`${field} min-h-48 whitespace-pre-wrap normal-case tracking-normal`}
          />
        </label>
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="damage-guest-note">
          Calm guest note
          <textarea
            id="damage-guest-note"
            data-bot="damage-guest-note"
            ref={noteRef}
            readOnly
            value={noteText}
            onFocus={(event) => event.currentTarget.select()}
            className={`${field} min-h-48 whitespace-pre-wrap normal-case tracking-normal`}
          />
        </label>
      </div>
    </section>
  );
}

function Stat({ id, label, value }: { id: string; label: string; value: string }) {
  return (
    <div data-bot={`damage-stat-${id}`} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-4 py-3">
      <p className="font-display text-2xl text-[var(--uml-ink)]">{value}</p>
      <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{label}</p>
    </div>
  );
}
