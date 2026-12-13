/**
 * Side 1 owner desk for property policies, renewals, and vendor certificates.
 *
 * Alpine Pine and Fresh Snow both come from `--uml-*` tokens.
 * Starter rows stay blank until the owner records the policy or certificate.
 * A partner session passes `hideLindon` and never sees that house.
 */
import * as React from 'react';
import { Copy, Download, Shield } from 'lucide-react';
import {
  CARRIER_LIMIT,
  CONTACT_LIMIT,
  COVERAGE_KINDS,
  COVERAGE_STATUSES,
  HOUSE_LABEL,
  HOUSE_SHORT,
  INSURANCE_HONESTY,
  KIND_LABEL,
  LABEL_LIMIT,
  NOTE_LIMIT,
  POLICY_REF_LIMIT,
  RENEWAL_WINDOW_DAYS,
  SLOT_LABEL,
  STATUS_LABEL,
  addInsuranceRecord,
  deleteInsuranceRecord,
  exportInsuranceCsv,
  exportInsuranceJson,
  formatInsuranceBinderText,
  insuranceDeskLead,
  insuranceHouseBoundary,
  insuranceRefusalMessage,
  isInsuranceDate,
  listInsurance,
  listRenewalAlerts,
  loadInsuranceVault,
  projectInsuranceVault,
  renewInsuranceRecord,
  resetVisibleInsurance,
  resolveInsuranceToday,
  saveInsuranceVault,
  slotsForHouse,
  starterInsuranceVault,
  summarizeInsurance,
  updateInsuranceRecord,
  visibleInsuranceHouses,
  type CoverageKind,
  type CoverageSlot,
  type CoverageStatus,
  type InsuranceDraft,
  type InsuranceHouseId,
  type InsurancePatch,
  type InsuranceVault,
  type ListedCoverage,
} from '../lib/insurance-vault';

export type InsuranceVaultDeskProps = {
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="insurance-vault-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="insurance-vault-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="insurance-vault-desk"] button,
[data-bot="insurance-vault-desk"] input,
[data-bot="insurance-vault-desk"] select,
[data-bot="insurance-vault-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="insurance-vault-desk"] *,
  [data-bot="insurance-vault-desk"] *::before,
  [data-bot="insurance-vault-desk"] *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipIdle =
  'rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn =
  'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-surface-2)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-ink)]';
const field =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-2 text-sm text-[var(--uml-ink)]';

type HouseFilter = InsuranceHouseId | 'all';
type KindFilter = CoverageKind | 'all';
type StatusFilter = CoverageStatus | 'all';

type Draft = {
  house: InsuranceHouseId;
  slot: CoverageSlot;
  label: string;
  carrier: string;
  policyRef: string;
  effectiveDate: string;
  renewalDate: string;
  coverageNote: string;
  agentContact: string;
};

function blankDraft(hideLindon: boolean): Draft {
  const house = visibleInsuranceHouses(hideLindon)[0] ?? 'river';
  const slot = slotsForHouse(house)[0] ?? 'str_dwelling';
  return {
    house,
    slot,
    label: '',
    carrier: '',
    policyRef: '',
    effectiveDate: '',
    renewalDate: '',
    coverageNote: '',
    agentContact: '',
  };
}

function readInitial(hideLindon: boolean): InsuranceVault {
  if (typeof window === 'undefined') return projectInsuranceVault(starterInsuranceVault(), { hideLindon });
  try {
    return loadInsuranceVault(window.localStorage, { hideLindon });
  } catch {
    return projectInsuranceVault(starterInsuranceVault(), { hideLindon });
  }
}

function download(filename: string, mime: string, body: string) {
  if (typeof document === 'undefined') return;
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function statusTone(status: CoverageStatus): string {
  if (status === 'active') return 'var(--uml-glacier)';
  if (status === 'expiring_soon') return 'var(--uml-gold)';
  if (status === 'expired') return 'var(--uml-ink)';
  return 'var(--uml-muted)';
}

function CoverageRow({
  row,
  onCommit,
  onRenew,
  onDelete,
}: {
  row: ListedCoverage;
  onCommit: (id: string, patch: InsurancePatch) => boolean;
  onRenew: (id: string, patch: InsurancePatch) => void;
  onDelete: (id: string) => void;
}) {
  const [carrier, setCarrier] = React.useState(row.carrier);
  const [policyRef, setPolicyRef] = React.useState(row.policyRef);
  const [effectiveDate, setEffectiveDate] = React.useState(row.effectiveDate);
  const [renewalDate, setRenewalDate] = React.useState(row.renewalDate);
  const [coverageNote, setCoverageNote] = React.useState(row.coverageNote);
  const [agentContact, setAgentContact] = React.useState(row.agentContact);
  const [label, setLabel] = React.useState(row.label);

  function patch(): InsurancePatch {
    return {
      label: row.starterId ? undefined : label,
      carrier,
      policyRef,
      effectiveDate,
      renewalDate,
      coverageNote,
      agentContact,
    };
  }

  const days = row.daysUntilRenewal === null ? 'n/a' : String(row.daysUntilRenewal);

  return (
    <article
      data-bot="insurance-row"
      data-house={row.house}
      data-slot={row.slot}
      data-kind={row.kind}
      data-status={row.status}
      data-id={row.id}
      className="rounded-2xl border border-[var(--uml-line)] p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
            {HOUSE_SHORT[row.house]} · {row.slotLabel} · {row.kindLabel}
          </p>
          {row.starterId ? (
            <h3 className="mt-1 text-lg text-[var(--uml-ink)]">{row.label}</h3>
          ) : (
            <label className="mt-2 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Name
              <input
                data-bot="insurance-row-label"
                value={label}
                maxLength={LABEL_LIMIT}
                autoComplete="off"
                onChange={(event) => setLabel(event.target.value)}
                className={field}
              />
            </label>
          )}
        </div>
        <p className="text-xs uppercase tracking-[0.14em]" style={{ color: statusTone(row.status) }}>
          {row.statusLabel}
          <span className="mt-1 block normal-case tracking-normal text-[var(--uml-muted)]">{days} days</span>
        </p>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Carrier
          <input
            data-bot="insurance-carrier"
            value={carrier}
            maxLength={CARRIER_LIMIT}
            autoComplete="off"
            onChange={(event) => setCarrier(event.target.value)}
            className={field}
          />
        </label>
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Policy reference
          <input
            data-bot="insurance-policy-ref"
            value={policyRef}
            maxLength={POLICY_REF_LIMIT}
            autoComplete="off"
            placeholder="On file in Bitwarden"
            onChange={(event) => setPolicyRef(event.target.value)}
            className={field}
          />
        </label>
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Effective date
          <input
            data-bot="insurance-effective"
            type="date"
            value={effectiveDate}
            onChange={(event) => setEffectiveDate(event.target.value)}
            className={field}
          />
        </label>
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Renewal date
          <input
            data-bot="insurance-renewal"
            type="date"
            value={renewalDate}
            onChange={(event) => setRenewalDate(event.target.value)}
            className={field}
          />
        </label>
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
          Coverage note
          <input
            data-bot="insurance-note"
            value={coverageNote}
            maxLength={NOTE_LIMIT}
            autoComplete="off"
            onChange={(event) => setCoverageNote(event.target.value)}
            className={field}
          />
        </label>
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
          Agent contact
          <input
            data-bot="insurance-agent"
            value={agentContact}
            maxLength={CONTACT_LIMIT}
            autoComplete="off"
            placeholder="On file in Bitwarden"
            onChange={(event) => setAgentContact(event.target.value)}
            className={field}
          />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot="insurance-row-save"
          onClick={() => onCommit(row.id, patch())}
          className={chipOn}
        >
          Save row
        </button>
        {isInsuranceDate(renewalDate) ? (
          <button type="button" data-bot="insurance-renew" onClick={() => onRenew(row.id, patch())} className={chipOn}>
            Mark Renewed (+1 yr)
          </button>
        ) : null}
        {row.starterId ? null : (
          <button type="button" data-bot="insurance-delete" onClick={() => onDelete(row.id)} className={chipIdle}>
            Delete custom row
          </button>
        )}
      </div>
    </article>
  );
}

export function InsuranceVaultDesk({ hideLindon = false, todayIso }: InsuranceVaultDeskProps) {
  const today = React.useMemo(() => resolveInsuranceToday(todayIso), [todayIso]);
  const [vault, setVault] = React.useState<InsuranceVault>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [kind, setKind] = React.useState<KindFilter>('all');
  const [status, setStatus] = React.useState<StatusFilter>('all');
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon));
  const [notice, setNotice] = React.useState('');
  const binderRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);

  const houses = visibleInsuranceHouses(hideLindon);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const draftSlots = slotsForHouse(draft.house);
  const draftSlot = draftSlots.includes(draft.slot) ? draft.slot : draftSlots[0] ?? 'str_dwelling';

  const summary = React.useMemo(
    () => summarizeInsurance(vault, { hideLindon, todayIso: today }),
    [vault, hideLindon, today],
  );
  const rows = React.useMemo(
    () =>
      listInsurance(vault, {
        hideLindon,
        todayIso: today,
        house: activeHouse,
        kind,
        status,
      }),
    [vault, hideLindon, today, activeHouse, kind, status],
  );
  const alerts = React.useMemo(
    () => listRenewalAlerts(vault, { hideLindon, todayIso: today }),
    [vault, hideLindon, today],
  );
  const binder = React.useMemo(
    () => formatInsuranceBinderText(vault, { hideLindon, todayIso: today }),
    [vault, hideLindon, today],
  );

  React.useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    skipSave.current = true;
    setVault(readInitial(hideLindon));
    setHouse('all');
    setKind('all');
    setStatus('all');
    setDraft(blankDraft(hideLindon));
    setNotice('');
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveInsuranceVault(window.localStorage, vault, { hideLindon });
  }, [vault, hideLindon]);

  function onCommit(id: string, patch: InsurancePatch): boolean {
    const result = updateInsuranceRecord(vault, id, patch, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(insuranceRefusalMessage(result.reason));
      return false;
    }
    setVault(result.vault);
    setNotice('Saved the policy row.');
    return true;
  }

  function onRenew(id: string, patch: InsurancePatch) {
    const saved = updateInsuranceRecord(vault, id, patch, { hideLindon, todayIso: today });
    if (!saved.ok) {
      setNotice(insuranceRefusalMessage(saved.reason));
      return;
    }
    const renewed = renewInsuranceRecord(saved.vault, id, { hideLindon, todayIso: today });
    if (!renewed.ok) {
      setVault(saved.vault);
      setNotice(insuranceRefusalMessage(renewed.reason));
      return;
    }
    setVault(renewed.vault);
    setNotice('Renewal date moved forward one year.');
  }

  function onDelete(id: string) {
    const result = deleteInsuranceRecord(vault, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(insuranceRefusalMessage(result.reason));
      return;
    }
    setVault(result.vault);
    setNotice('Removed the custom row.');
  }

  function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input: InsuranceDraft = {
      house: draft.house,
      slot: draftSlot,
      label: draft.label,
      carrier: draft.carrier,
      policyRef: draft.policyRef,
      effectiveDate: draft.effectiveDate,
      renewalDate: draft.renewalDate,
      coverageNote: draft.coverageNote,
      agentContact: draft.agentContact,
    };
    const result = addInsuranceRecord(vault, input, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(insuranceRefusalMessage(result.reason));
      return;
    }
    setVault(result.vault);
    setDraft((current) => ({
      ...current,
      label: '',
      carrier: '',
      policyRef: '',
      effectiveDate: '',
      renewalDate: '',
      coverageNote: '',
      agentContact: '',
    }));
    setNotice('Added the policy or certificate.');
  }

  function onReset() {
    setVault(resetVisibleInsurance(vault, { hideLindon, todayIso: today }));
    setNotice('Visible rows are back to blank starter slots.');
  }

  async function onCopy() {
    const node = binderRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(binder);
      setNotice('Copied the insurance and COI binder.');
    } catch {
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The binder is selected in the box.');
    }
  }

  function onCsv() {
    const body = exportInsuranceCsv(vault, { hideLindon, todayIso: today });
    download(`uml-insurance-vault-${today}.csv`, 'text/csv;charset=utf-8', body);
    setNotice('Downloaded the insurance CSV.');
  }

  function onJson() {
    const body = exportInsuranceJson(vault, { hideLindon, todayIso: today });
    download(`uml-insurance-vault-${today}.json`, 'application/json', body);
    setNotice('Downloaded the insurance JSON backup.');
  }

  return (
    <section
      data-bot="insurance-vault-desk"
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-houses={houses.join(',')}
      className="rounded-3xl p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Owner property insurance and COI vault"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner operations</p>
          <h2 className="font-display mt-1 flex items-center gap-2 text-3xl text-[var(--uml-ink)]">
            <Shield aria-hidden="true" className="h-7 w-7 text-[var(--uml-gold)]" />
            Insurance and COI vault
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{insuranceDeskLead(hideLindon)}</p>
        </div>
        <button type="button" data-bot="insurance-reset" onClick={onReset} className={chipIdle}>
          Reset Visible Defaults
        </button>
      </header>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {houses.map((id) => (
          <p key={id} data-bot="insurance-boundary" data-house={id} className="text-sm leading-6 text-[var(--uml-muted)]">
            {insuranceHouseBoundary(id)}
          </p>
        ))}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5" data-bot="insurance-kpis">
        <Kpi label="Total Tracked" value={String(summary.total)} detail="Policies and certificates" />
        <Kpi label="Active" value={String(summary.active)} detail={`Renewal beyond ${RENEWAL_WINDOW_DAYS} days`} />
        <Kpi label="Expiring <=45d" value={String(summary.expiringSoon)} detail="Due within 45 days" />
        <Kpi label="Expired" value={String(summary.expired)} detail="Renewal date has passed" />
        <Kpi label="Unrecorded" value={String(summary.unrecorded)} detail="Carrier or renewal still blank" />
      </div>

      <div className="mt-6 flex flex-col gap-4">
        <FilterRow label="House">
          <FilterChip on={activeHouse === 'all'} onClick={() => setHouse('all')} bot="insurance-house" house="all">
            All
          </FilterChip>
          {houses.map((id) => (
            <FilterChip key={id} on={activeHouse === id} onClick={() => setHouse(id)} bot="insurance-house" house={id}>
              {HOUSE_LABEL[id]}
            </FilterChip>
          ))}
        </FilterRow>
        <FilterRow label="Kind">
          <FilterChip on={kind === 'all'} onClick={() => setKind('all')} bot="insurance-kind" kind="all">
            All
          </FilterChip>
          {COVERAGE_KINDS.map((id) => (
            <FilterChip key={id} on={kind === id} onClick={() => setKind(id)} bot="insurance-kind" kind={id}>
              {KIND_LABEL[id]}
            </FilterChip>
          ))}
        </FilterRow>
        <FilterRow label="Status">
          <FilterChip on={status === 'all'} onClick={() => setStatus('all')} bot="insurance-status" status="all">
            All
          </FilterChip>
          {COVERAGE_STATUSES.map((id) => (
            <FilterChip key={id} on={status === id} onClick={() => setStatus(id)} bot="insurance-status" status={id}>
              {STATUS_LABEL[id]}
            </FilterChip>
          ))}
        </FilterRow>
      </div>

      <div className="mt-6" data-bot="insurance-alerts">
        <h3 className="font-display text-xl text-[var(--uml-ink)]">Renewal alerts</h3>
        {alerts.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--uml-muted)]">No dated renewal is expired or inside 45 days.</p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {alerts.map((row) => (
              <li key={row.id} data-bot="insurance-alert" data-house={row.house} data-status={row.status} className="text-sm text-[var(--uml-ink)]">
                {HOUSE_SHORT[row.house]} · {row.label} · {row.statusLabel}
                {row.daysUntilRenewal === null ? '' : ` · ${row.daysUntilRenewal} days`}
              </li>
            ))}
          </ul>
        )}
      </div>

      <form data-bot="insurance-add-form" onSubmit={onCreate} className="mt-6 rounded-2xl border border-[var(--uml-line)] p-4">
        <h3 className="font-display text-xl text-[var(--uml-ink)]">Add Policy / COI</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            House
            <select
              data-bot="insurance-draft-house"
              value={draft.house}
              onChange={(event) => {
                const next = event.target.value as InsuranceHouseId;
                const nextSlots = slotsForHouse(next);
                setDraft((current) => ({
                  ...current,
                  house: next,
                  slot: nextSlots.includes(current.slot) ? current.slot : nextSlots[0] ?? 'str_dwelling',
                }));
              }}
              className={field}
            >
              {houses.map((id) => (
                <option key={id} value={id}>
                  {HOUSE_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Coverage slot
            <select
              data-bot="insurance-draft-slot"
              value={draftSlot}
              onChange={(event) => setDraft((current) => ({ ...current, slot: event.target.value as CoverageSlot }))}
              className={field}
            >
              {draftSlots.map((id) => (
                <option key={id} value={id}>
                  {SLOT_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
            Name
            <input
              data-bot="insurance-draft-label"
              value={draft.label}
              maxLength={LABEL_LIMIT}
              autoComplete="off"
              onChange={(event) => setDraft((current) => ({ ...current, label: event.target.value }))}
              className={field}
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Carrier
            <input
              data-bot="insurance-draft-carrier"
              value={draft.carrier}
              maxLength={CARRIER_LIMIT}
              autoComplete="off"
              onChange={(event) => setDraft((current) => ({ ...current, carrier: event.target.value }))}
              className={field}
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Policy reference
            <input
              data-bot="insurance-draft-ref"
              value={draft.policyRef}
              maxLength={POLICY_REF_LIMIT}
              autoComplete="off"
              placeholder="On file in Bitwarden"
              onChange={(event) => setDraft((current) => ({ ...current, policyRef: event.target.value }))}
              className={field}
            />
          </label>
        </div>
        <button type="submit" data-bot="insurance-add" className={`${chipOn} mt-4`}>
          Add Policy / COI
        </button>
      </form>

      <div className="mt-6 flex flex-col gap-3">
        <h3 className="font-display text-xl text-[var(--uml-ink)]">Showing {rows.length}</h3>
        {rows.length === 0 ? (
          <p className="text-sm text-[var(--uml-muted)]">No policies or certificates on this view.</p>
        ) : (
          rows.map((row) => (
            <CoverageRow
              key={`${row.id}:${row.updatedAt}:${row.renewalDate}:${row.carrier}`}
              row={row}
              onCommit={onCommit}
              onRenew={onRenew}
              onDelete={onDelete}
            />
          ))
        )}
      </div>

      <div className="mt-6 rounded-2xl border border-[var(--uml-line)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-xl text-[var(--uml-ink)]">Insurance and COI binder</h3>
          <div className="flex flex-wrap gap-2">
            <button type="button" data-bot="insurance-copy-binder" onClick={() => void onCopy()} className={chipOn}>
              <Copy aria-hidden="true" className="mr-1 inline h-3.5 w-3.5" />
              Copy Binder Summary
            </button>
            <button type="button" data-bot="insurance-export-csv" onClick={onCsv} className={chipIdle}>
              <Download aria-hidden="true" className="mr-1 inline h-3.5 w-3.5" />
              Export CSV
            </button>
            <button type="button" data-bot="insurance-export-json" onClick={onJson} className={chipIdle}>
              <Download aria-hidden="true" className="mr-1 inline h-3.5 w-3.5" />
              Export JSON
            </button>
          </div>
        </div>
        <textarea
          ref={binderRef}
          readOnly
          value={binder}
          spellCheck={false}
          data-bot="insurance-binder"
          aria-label="Insurance and COI binder"
          onFocus={(event) => event.currentTarget.select()}
          className={`${field} mt-3 min-h-64 font-mono text-xs leading-5`}
        />
        <p data-bot="insurance-honesty" className="mt-3 text-sm leading-6 text-[var(--uml-muted)]">
          {INSURANCE_HONESTY}
        </p>
      </div>

      {notice ? (
        <p data-bot="insurance-notice" role="status" aria-live="polite" className="mt-4 text-sm text-[var(--uml-ink)]">
          {notice}
        </p>
      ) : null}
    </section>
  );
}

function Kpi({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <article className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4" data-bot="insurance-kpi">
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{label}</p>
      <p className="mt-2 text-2xl text-[var(--uml-ink)]">{value}</p>
      <p className="mt-1 text-xs text-[var(--uml-muted)]">{detail}</p>
    </article>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function FilterChip({
  on,
  onClick,
  children,
  bot,
  house,
  kind,
  status,
}: {
  on: boolean;
  onClick: () => void;
  children: string;
  bot: string;
  house?: string;
  kind?: string;
  status?: string;
}) {
  return (
    <button
      type="button"
      data-bot={bot}
      data-house={house}
      data-kind={kind}
      data-status={status}
      data-on={on ? 'yes' : 'no'}
      aria-pressed={on}
      onClick={onClick}
      className={on ? chipOn : chipIdle}
    >
      {children}
    </button>
  );
}
