/**
 * Side 1 owner desk for emergency utility, municipal, and service portals.
 *
 * Alpine Pine and Fresh Snow both come from `--uml-*` tokens.
 * Starter slots stay blank until the owner records the real provider.
 * A partner session passes `hideLindon` and never sees that house.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw, Zap } from 'lucide-react';
import {
  HOUSE_LABEL,
  HOUSE_SHORT,
  KIND_LABEL,
  LABEL_LIMIT,
  NOTE_LIMIT,
  PORTAL_LIMIT,
  PROVIDER_LIMIT,
  UTILITY_SECURITY_BANNER,
  VAULT_LABEL_LIMIT,
  VERIFY_WINDOW_DAYS,
  addCustomUtilitySlot,
  deleteCustomUtilitySlot,
  exportUtilityCsv,
  exportUtilityJson,
  formatUtilityDispatchText,
  listUtilitySlots,
  loadUtilityDirectory,
  projectUtilityDirectory,
  resetVisibleUtilities,
  resolveUtilityToday,
  saveUtilityDirectory,
  starterUtilityDirectory,
  summarizeUtilities,
  updateUtilitySlot,
  utilityDeskLead,
  utilityHouseBoundary,
  utilityKindsForHouse,
  utilityRefusalMessage,
  verifyUtilitySlot,
  visibleUtilityHouses,
  visibleUtilityKinds,
  type CustomUtilityInput,
  type ListedUtility,
  type UtilityDirectory,
  type UtilityHouseId,
  type UtilityKind,
  type UtilityPatch,
  type UtilityStatus,
} from '../lib/utility-contacts';

export type UtilityContactsDeskProps = {
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="utility-contacts-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="utility-contacts-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="utility-contacts-desk"] button,
[data-bot="utility-contacts-desk"] input,
[data-bot="utility-contacts-desk"] select,
[data-bot="utility-contacts-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="utility-contacts-desk"] *,
  [data-bot="utility-contacts-desk"] *::before,
  [data-bot="utility-contacts-desk"] *::after {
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

type HouseFilter = UtilityHouseId | 'all';
type KindFilter = UtilityKind | 'all';

type Draft = {
  house: UtilityHouseId;
  kind: UtilityKind;
  label: string;
  providerName: string;
  portalRef: string;
  bitwardenItemLabel: string;
  notes: string;
};

function blankDraft(hideLindon: boolean): Draft {
  const house = visibleUtilityHouses(hideLindon)[0] ?? 'river';
  const kind = utilityKindsForHouse(house)[0] ?? 'electric';
  return { house, kind, label: '', providerName: '', portalRef: '', bitwardenItemLabel: '', notes: '' };
}

function readInitial(hideLindon: boolean): UtilityDirectory {
  if (typeof window === 'undefined') return projectUtilityDirectory(starterUtilityDirectory(), { hideLindon });
  try {
    return loadUtilityDirectory(window.localStorage, { hideLindon });
  } catch {
    return projectUtilityDirectory(starterUtilityDirectory(), { hideLindon });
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

function statusTone(status: UtilityStatus): string {
  if (status === 'verified') return 'var(--uml-glacier)';
  if (status === 'stale') return 'var(--uml-gold)';
  return 'var(--uml-muted)';
}

function SlotRow({
  slot,
  onCommit,
  onVerify,
  onDelete,
}: {
  slot: ListedUtility;
  onCommit: (id: string, patch: UtilityPatch) => void;
  onVerify: (id: string, patch: UtilityPatch) => void;
  onDelete: (id: string) => void;
}) {
  const [providerName, setProviderName] = React.useState(slot.providerName);
  const [portalRef, setPortalRef] = React.useState(slot.portalRef);
  const [bitwardenItemLabel, setBitwardenItemLabel] = React.useState(slot.bitwardenItemLabel);
  const [notes, setNotes] = React.useState(slot.notes);
  const tone = statusTone(slot.status);

  React.useEffect(() => {
    setProviderName(slot.providerName);
    setPortalRef(slot.portalRef);
    setBitwardenItemLabel(slot.bitwardenItemLabel);
    setNotes(slot.notes);
  }, [slot.providerName, slot.portalRef, slot.bitwardenItemLabel, slot.notes]);

  function patch(): UtilityPatch {
    return { providerName, portalRef, bitwardenItemLabel, notes };
  }

  return (
    <article
      data-bot="utility-slot"
      data-id={slot.id}
      data-house={slot.house}
      data-kind={slot.kind}
      data-status={slot.status}
      data-starter={slot.starterId ?? ''}
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4"
      style={{ borderLeft: `3px solid ${tone}` }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
            {slot.houseLabel} · {slot.kindLabel}
            {slot.starterId ? ' · Starter' : ' · Custom'}
          </p>
          <h3 className="font-display mt-1 text-2xl text-[var(--uml-ink)]">{slot.label}</h3>
        </div>
        <p className="text-xs uppercase tracking-[0.16em]" style={{ color: tone }} data-bot="utility-status">
          {slot.statusLabel}
        </p>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Provider Name
          <input
            data-bot="utility-provider"
            value={providerName}
            maxLength={PROVIDER_LIMIT}
            autoComplete="off"
            spellCheck={false}
            placeholder="Provider name"
            onChange={(event) => setProviderName(event.target.value)}
            onBlur={() => onCommit(slot.id, patch())}
            className={field}
          />
        </label>
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Portal Reference / Search Note
          <input
            data-bot="utility-portal"
            value={portalRef}
            maxLength={PORTAL_LIMIT}
            autoComplete="off"
            spellCheck={false}
            placeholder="Outage map link or provider search note"
            onChange={(event) => setPortalRef(event.target.value)}
            onBlur={() => onCommit(slot.id, patch())}
            className={field}
          />
        </label>
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Bitwarden Item Label
          <input
            data-bot="utility-bitwarden"
            value={bitwardenItemLabel}
            maxLength={VAULT_LABEL_LIMIT}
            autoComplete="off"
            spellCheck={false}
            placeholder="Vault item label only"
            onChange={(event) => setBitwardenItemLabel(event.target.value)}
            onBlur={() => onCommit(slot.id, patch())}
            className={field}
          />
        </label>
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Notes
          <textarea
            data-bot="utility-notes"
            value={notes}
            maxLength={NOTE_LIMIT}
            rows={2}
            autoComplete="off"
            spellCheck={false}
            placeholder="Service note without account numbers"
            onChange={(event) => setNotes(event.target.value)}
            onBlur={() => onCommit(slot.id, patch())}
            className={field}
          />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {slot.lastVerifiedIso ? (
          <span className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Last checked {slot.lastVerifiedIso}
          </span>
        ) : null}
        <button type="button" data-bot="utility-verify" onClick={() => onVerify(slot.id, patch())} className={chipOn}>
          Verify Today
        </button>
        {slot.starterId ? null : (
          <button type="button" data-bot="utility-delete" onClick={() => onDelete(slot.id)} className={chipIdle}>
            Delete custom slot
          </button>
        )}
      </div>
    </article>
  );
}

export function UtilityContactsDesk({ hideLindon = false, todayIso }: UtilityContactsDeskProps) {
  const today = React.useMemo(() => resolveUtilityToday(todayIso), [todayIso]);
  const [directory, setDirectory] = React.useState<UtilityDirectory>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [kind, setKind] = React.useState<KindFilter>('all');
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon));
  const [notice, setNotice] = React.useState('');
  const cardRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);

  const houses = visibleUtilityHouses(hideLindon);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const kindChoices = visibleUtilityKinds({ hideLindon, house: activeHouse });
  const activeKind: KindFilter = kind !== 'all' && !kindChoices.includes(kind) ? 'all' : kind;
  const formHouse: UtilityHouseId = hideLindon && draft.house === 'lindon' ? 'river' : draft.house;
  const formKinds = utilityKindsForHouse(formHouse);
  const formKind = formKinds.includes(draft.kind) ? draft.kind : formKinds[0] ?? 'electric';

  const summary = React.useMemo(
    () => summarizeUtilities(directory, { hideLindon, todayIso: today }),
    [directory, hideLindon, today],
  );
  const slots = React.useMemo(
    () => listUtilitySlots(directory, { hideLindon, todayIso: today, house: activeHouse, kind: activeKind }),
    [directory, hideLindon, today, activeHouse, activeKind],
  );
  const card = React.useMemo(
    () => formatUtilityDispatchText(directory, { hideLindon, todayIso: today, house: activeHouse, kind: activeKind }),
    [directory, hideLindon, today, activeHouse, activeKind],
  );

  React.useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    skipSave.current = true;
    setDirectory(readInitial(hideLindon));
    setHouse('all');
    setKind('all');
    setDraft(blankDraft(hideLindon));
    setNotice('');
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveUtilityDirectory(window.localStorage, directory, { hideLindon });
  }, [directory, hideLindon]);

  function onCommit(id: string, patch: UtilityPatch) {
    const result = updateUtilitySlot(directory, id, patch, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(utilityRefusalMessage(result.reason));
      return;
    }
    setDirectory(result.directory);
    setNotice('Saved the utility slot.');
  }

  function onVerify(id: string, patch: UtilityPatch) {
    const saved = updateUtilitySlot(directory, id, patch, { hideLindon, todayIso: today });
    if (!saved.ok) {
      setNotice(utilityRefusalMessage(saved.reason));
      return;
    }
    const marked = verifyUtilitySlot(saved.directory, id, { hideLindon, todayIso: today });
    if (!marked.ok) {
      setDirectory(saved.directory);
      setNotice(utilityRefusalMessage(marked.reason));
      return;
    }
    setDirectory(marked.directory);
    setNotice('Marked verified today.');
  }

  function onDelete(id: string) {
    const result = deleteCustomUtilitySlot(directory, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(utilityRefusalMessage(result.reason));
      return;
    }
    setDirectory(result.directory);
    setNotice('Removed the custom utility slot.');
  }

  function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input: CustomUtilityInput = {
      house: formHouse,
      kind: formKind,
      label: draft.label,
      providerName: draft.providerName,
      portalRef: draft.portalRef,
      bitwardenItemLabel: draft.bitwardenItemLabel,
      notes: draft.notes,
    };
    const result = addCustomUtilitySlot(directory, input, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(utilityRefusalMessage(result.reason));
      return;
    }
    setDirectory(result.directory);
    setDraft((current) => ({ ...current, label: '', providerName: '', portalRef: '', bitwardenItemLabel: '', notes: '' }));
    setNotice('Added the custom utility slot.');
  }

  function onReset() {
    setDirectory(resetVisibleUtilities(directory, { hideLindon, todayIso: today, house: activeHouse, kind: activeKind }));
    setNotice('Reset the visible utility slots. Starter rows are blank again.');
  }

  async function onCopy() {
    const node = cardRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(card);
      setNotice('Copied the utility dispatch card.');
    } catch {
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The card is selected in the box.');
    }
  }

  function onCsv() {
    const body = exportUtilityCsv(directory, { hideLindon, todayIso: today, house: activeHouse, kind: activeKind });
    download(`uml-utility-contacts-${today}.csv`, 'text/csv;charset=utf-8', body);
    setNotice('Downloaded the utility CSV for this view.');
  }

  function onJson() {
    const body = exportUtilityJson(directory, { hideLindon, todayIso: today, house: activeHouse, kind: activeKind });
    download(`uml-utility-contacts-${today}.json`, 'application/json', body);
    setNotice('Downloaded the utility JSON for this view.');
  }

  return (
    <section
      data-bot="utility-contacts-desk"
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-houses={houses.join(',')}
      data-total={String(summary.total)}
      className="rounded-3xl p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Owner emergency utility directory"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner operations</p>
          <h2 className="font-display mt-1 flex items-center gap-2 text-3xl text-[var(--uml-ink)]">
            <Zap aria-hidden="true" className="h-7 w-7 text-[var(--uml-gold)]" />
            Utility and service portals
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{utilityDeskLead(hideLindon)}</p>
        </div>
      </header>

      <p
        data-bot="utility-security-banner"
        className="mt-4 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-4 py-3 text-sm leading-6 text-[var(--uml-ink)]"
      >
        {UTILITY_SECURITY_BANNER}
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {houses.map((id) => (
          <p key={id} data-bot="utility-boundary" data-house={id} className="text-sm leading-6 text-[var(--uml-muted)]">
            {utilityHouseBoundary(id, { hideLindon })}
          </p>
        ))}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-4" data-bot="utility-kpis">
        <Kpi kpi="total" label="Total Utility Slots" value={String(summary.total)} detail="On this desk" />
        <Kpi kpi="verified" label="Verified" value={String(summary.verified)} detail={`Checked within ${VERIFY_WINDOW_DAYS} days`} />
        <Kpi
          kpi="stale"
          label="Needs Refresh >180d"
          value={String(summary.stale)}
          detail="Missing a check, or last checked more than 180 days ago"
        />
        <Kpi kpi="unrecorded" label="Unrecorded" value={String(summary.unrecorded)} detail="Provider name still blank" />
      </div>

      <div className="mt-6 flex flex-col gap-4">
        <FilterRow label="House">
          <FilterChip on={activeHouse === 'all'} onClick={() => setHouse('all')} bot="utility-house" house="all">
            All
          </FilterChip>
          {houses.map((id) => (
            <FilterChip key={id} on={activeHouse === id} onClick={() => setHouse(id)} bot="utility-house" house={id}>
              {HOUSE_SHORT[id]}
            </FilterChip>
          ))}
        </FilterRow>
        <FilterRow label="Kind">
          <FilterChip on={activeKind === 'all'} onClick={() => setKind('all')} bot="utility-kind" kind="all">
            All
          </FilterChip>
          {kindChoices.map((id) => (
            <FilterChip key={id} on={activeKind === id} onClick={() => setKind(id)} bot="utility-kind" kind={id}>
              {KIND_LABEL[id]}
            </FilterChip>
          ))}
        </FilterRow>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        <h3 className="font-display text-xl text-[var(--uml-ink)]">Showing {slots.length}</h3>
        {slots.length === 0 ? (
          <p className="text-sm text-[var(--uml-muted)]">No utility slots on this view.</p>
        ) : (
          slots.map((slot) => (
            <SlotRow key={slot.id} slot={slot} onCommit={onCommit} onVerify={onVerify} onDelete={onDelete} />
          ))
        )}
      </div>

      <form data-bot="utility-add-form" onSubmit={onCreate} className="mt-6 rounded-2xl border border-[var(--uml-line)] p-4">
        <h3 className="font-display text-xl text-[var(--uml-ink)]">Add Custom Utility Slot</h3>
        <p className="mt-1 text-sm text-[var(--uml-muted)]">Names, outage links, and vault labels only.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            House
            <select
              data-bot="utility-draft-house"
              value={formHouse}
              onChange={(event) => {
                const next = event.target.value as UtilityHouseId;
                const nextKinds = utilityKindsForHouse(next);
                setDraft((current) => ({
                  ...current,
                  house: next,
                  kind: nextKinds.includes(current.kind) ? current.kind : nextKinds[0] ?? 'electric',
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
            Kind
            <select
              data-bot="utility-draft-kind"
              value={formKind}
              onChange={(event) => setDraft((current) => ({ ...current, kind: event.target.value as UtilityKind }))}
              className={field}
            >
              {formKinds.map((id) => (
                <option key={id} value={id}>
                  {KIND_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
            Slot name
            <input
              data-bot="utility-draft-label"
              value={draft.label}
              maxLength={LABEL_LIMIT}
              autoComplete="off"
              onChange={(event) => setDraft((current) => ({ ...current, label: event.target.value }))}
              className={field}
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Provider Name
            <input
              data-bot="utility-draft-provider"
              value={draft.providerName}
              maxLength={PROVIDER_LIMIT}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setDraft((current) => ({ ...current, providerName: event.target.value }))}
              className={field}
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Portal Reference / Search Note
            <input
              data-bot="utility-draft-portal"
              value={draft.portalRef}
              maxLength={PORTAL_LIMIT}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setDraft((current) => ({ ...current, portalRef: event.target.value }))}
              className={field}
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Bitwarden Item Label
            <input
              data-bot="utility-draft-bitwarden"
              value={draft.bitwardenItemLabel}
              maxLength={VAULT_LABEL_LIMIT}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setDraft((current) => ({ ...current, bitwardenItemLabel: event.target.value }))}
              className={field}
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Notes
            <input
              data-bot="utility-draft-notes"
              value={draft.notes}
              maxLength={NOTE_LIMIT}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
              className={field}
            />
          </label>
        </div>
        <button type="submit" data-bot="utility-add-save" className={`${chipOn} mt-4`}>
          Add Custom Utility Slot
        </button>
      </form>

      <div className="mt-6 rounded-2xl border border-[var(--uml-line)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-xl text-[var(--uml-ink)]">Owner Utility Dispatch Card</h3>
          <div className="flex flex-wrap gap-2">
            <button type="button" data-bot="utility-copy-dispatch" onClick={() => void onCopy()} className={chipOn}>
              <Copy aria-hidden="true" className="mr-1 inline h-3.5 w-3.5" />
              Copy Dispatch Card
            </button>
            <button type="button" data-bot="utility-export-csv" onClick={onCsv} className={chipIdle}>
              <Download aria-hidden="true" className="mr-1 inline h-3.5 w-3.5" />
              Export CSV
            </button>
            <button type="button" data-bot="utility-export-json" onClick={onJson} className={chipIdle}>
              <Download aria-hidden="true" className="mr-1 inline h-3.5 w-3.5" />
              Export JSON
            </button>
            <button type="button" data-bot="utility-reset-visible" onClick={onReset} className={chipIdle}>
              <RotateCcw aria-hidden="true" className="mr-1 inline h-3.5 w-3.5" />
              Reset Visible
            </button>
          </div>
        </div>
        <textarea
          ref={cardRef}
          readOnly
          value={card}
          spellCheck={false}
          data-bot="utility-dispatch"
          aria-label="Owner utility dispatch card"
          onFocus={(event) => event.currentTarget.select()}
          className={`${field} mt-3 min-h-64 font-mono text-xs leading-5`}
        />
      </div>

      {notice ? (
        <p data-bot="utility-notice" role="status" aria-live="polite" className="mt-4 text-sm text-[var(--uml-ink)]">
          {notice}
        </p>
      ) : null}
    </section>
  );
}

function Kpi({ kpi, label, value, detail }: { kpi: string; label: string; value: string; detail: string }) {
  return (
    <article className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4" data-bot="utility-kpi" data-kpi={kpi}>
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
}: {
  on: boolean;
  onClick: () => void;
  children: string;
  bot: string;
  house?: string;
  kind?: string;
}) {
  return (
    <button
      type="button"
      data-bot={bot}
      data-house={house}
      data-kind={kind}
      data-on={on ? 'yes' : 'no'}
      aria-pressed={on}
      onClick={onClick}
      className={on ? chipOn : chipIdle}
    >
      {children}
    </button>
  );
}
