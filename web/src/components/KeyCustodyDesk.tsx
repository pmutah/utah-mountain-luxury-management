/**
 * Side 1 owner desk for physical keys, garage remotes, and lockbox custody.
 *
 * Alpine Pine and Fresh Snow both come from `--uml-*` tokens.
 * The list starts empty. Starter names appear before they are loaded.
 * A read-only session passes `hideLindon` and never sees the Lindon House.
 * Saving in that mode leaves Lindon rows already in Storage on disk.
 */
import * as React from 'react';
import { Copy, Download, KeyRound } from 'lucide-react';
import {
  ALERT_FILTERS,
  ALERT_LABEL,
  CUSTODY_STATUSES,
  HOUSE_LABEL,
  HOUSE_SHORT,
  HOLDER_LIMIT,
  KIND_LABEL,
  LABEL_LIMIT,
  NOTE_LIMIT,
  STATUS_FILTERS,
  STATUS_FILTER_LABEL,
  STATUS_LABEL,
  applyKeyPack,
  buildKeyAuditBrief,
  checkOutKey,
  emptyKeyCustody,
  exportKeysCsv,
  exportKeysJson,
  flagKeyMissing,
  houseKeyFact,
  isCheckoutRole,
  isCustodyStatus,
  isKeyHouse,
  isKeyKind,
  keyCustodyKpis,
  keyDeskLead,
  keyHouseBars,
  keyRefusalMessage,
  keyRows,
  kindAllowed,
  kindsForHouse,
  loadKeyCustody,
  removeKeyAsset,
  resolveKeyToday,
  returnKeyToSafe,
  saveKeyAsset,
  saveKeyCustody,
  starterGap,
  verifyKeyToday,
  visibleKeyHouses,
  type CustodyStatus,
  type HouseKeyBar,
  type KeyAlertFilter,
  type KeyAsset,
  type KeyCheckout,
  type KeyHouseId,
  type KeyKind,
  type KeyResult,
  type KeyRow,
  type KeyStatusFilter,
} from '../lib/key-custody';

export type KeyCustodyDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="key-custody-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="key-custody-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="key-custody-desk"] button,
[data-bot="key-custody-desk"] input,
[data-bot="key-custody-desk"] select,
[data-bot="key-custody-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="key-custody-desk"] *,
  [data-bot="key-custody-desk"] *::before,
  [data-bot="key-custody-desk"] *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

const CHART_W = 640;
const CHART_H = 220;
const PAD_X = 28;
const PAD_TOP = 28;
const PAD_BOTTOM = 36;

const chipIdle =
  'rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn =
  'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-surface-2)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-ink)]';
const field =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-2 text-sm text-[var(--uml-ink)]';

type HouseFilter = KeyHouseId | 'all';

type Draft = {
  house: KeyHouseId;
  kind: KeyKind;
  label: string;
  note: string;
  custodyStatus: CustodyStatus;
  holderLabel: string;
  dueBackIso: string;
};

function blankDraft(hideLindon: boolean): Draft {
  const house = visibleKeyHouses(hideLindon)[0] ?? 'river';
  return {
    house,
    kind: kindsForHouse(house)[0] ?? 'entry_backup_key',
    label: '',
    note: '',
    custodyStatus: 'in_owner_safe',
    holderLabel: '',
    dueBackIso: '',
  };
}

function readInitial(hideLindon: boolean): KeyAsset[] {
  if (typeof window === 'undefined') return emptyKeyCustody();
  try {
    return loadKeyCustody(window.localStorage, { hideLindon });
  } catch {
    return emptyKeyCustody();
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

function toneFor(readiness: KeyRow['readiness']): string {
  if (readiness === 'rekey_alert') return 'var(--uml-danger)';
  if (readiness === 'return_overdue' || readiness === 'audit_due') return 'var(--uml-gold)';
  return 'var(--uml-glacier)';
}

function FilterChip({
  on,
  onClick,
  bot,
  house,
  status,
  alert,
  children,
}: {
  on: boolean;
  onClick: () => void;
  bot: string;
  house?: string;
  status?: string;
  alert?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      data-bot={bot}
      data-house={house}
      data-status={status}
      data-alert={alert}
      aria-pressed={on}
      onClick={onClick}
      className={on ? chipOn : chipIdle}
    >
      {children}
    </button>
  );
}

function Kpi({ label, value, detail, kpi }: { label: string; value: string; detail: string; kpi: string }) {
  return (
    <article
      data-bot="key-kpi"
      data-kpi={kpi}
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-4 py-3"
    >
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{label}</p>
      <p className="font-display mt-2 text-3xl text-[var(--uml-ink)]">{value}</p>
      <p className="mt-1 text-xs text-[var(--uml-muted)]">{detail}</p>
    </article>
  );
}

function KeyCard({
  asset,
  onReturn,
  onVerify,
  onMissing,
  onLockbox,
  onRemove,
  onCheckout,
  onNote,
}: {
  asset: KeyRow;
  onReturn: (id: string) => void;
  onVerify: (id: string) => void;
  onMissing: (id: string) => void;
  onLockbox: (id: string) => void;
  onRemove: (id: string) => void;
  onCheckout: (id: string, checkout: KeyCheckout) => boolean;
  onNote: (id: string, note: string) => void;
}) {
  const [role, setRole] = React.useState<KeyCheckout['role']>('cleaner');
  const [holder, setHolder] = React.useState('');
  const [due, setDue] = React.useState(asset.dueBackIso);
  const [note, setNote] = React.useState(asset.note);
  const tone = toneFor(asset.readiness);

  React.useEffect(() => {
    setNote(asset.note);
    setDue(asset.dueBackIso);
  }, [asset.note, asset.dueBackIso]);

  function submitCheckout(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = onCheckout(asset.id, { role, holderLabel: holder, dueBackIso: due });
    if (ok) {
      setHolder('');
      setDue('');
    }
  }

  return (
    <article
      data-bot="key-asset"
      data-id={asset.id}
      data-house={asset.house}
      data-kind={asset.kind}
      data-status={asset.custodyStatus}
      data-readiness={asset.readiness}
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4"
      style={{ borderLeft: `3px solid ${tone}` }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
            {asset.houseLabel} · {asset.kindLabel}
          </p>
          <h3 className="font-display mt-1 text-2xl text-[var(--uml-ink)]">{asset.label}</h3>
        </div>
        <p className="text-xs uppercase tracking-[0.16em]" style={{ color: tone }} data-bot="key-readiness">
          {asset.readinessLabel}
        </p>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-ink)]">{asset.guidance}</p>
      <p className="mt-2 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
        {asset.statusLabel}
        {' · '}
        Holder {asset.holderLabel || 'not recorded'}
        {' · '}
        Due {asset.dueBackIso || 'not recorded'}
        {' · '}
        Verified {asset.lastVerifiedIso || 'not recorded'}
      </p>
      <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
        Custody note
        <input
          data-bot="key-note"
          value={note}
          maxLength={NOTE_LIMIT}
          autoComplete="off"
          placeholder="Where the physical item sits"
          onChange={(event) => setNote(event.target.value)}
          onBlur={() => {
            if (note !== asset.note) onNote(asset.id, note);
          }}
          className={field}
        />
      </label>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot="key-return" className={chipOn} onClick={() => onReturn(asset.id)}>
          Return to Safe
        </button>
        <button type="button" data-bot="key-verify" className={chipIdle} onClick={() => onVerify(asset.id)}>
          Verify Today
        </button>
        <button type="button" data-bot="key-missing" className={chipIdle} onClick={() => onMissing(asset.id)}>
          Flag Missing
        </button>
        <button type="button" data-bot="key-lockbox" className={chipIdle} onClick={() => onLockbox(asset.id)}>
          On-site lockbox
        </button>
        <button type="button" data-bot="key-remove" className={chipIdle} onClick={() => onRemove(asset.id)}>
          Remove
        </button>
      </div>
      <form data-bot="key-checkout-form" onSubmit={submitCheckout} className="mt-4 grid gap-3 sm:grid-cols-4">
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Role
          <select
            data-bot="key-checkout-role"
            value={role}
            onChange={(event) => {
              if (isCheckoutRole(event.target.value)) setRole(event.target.value);
            }}
            className={field}
          >
            <option value="cleaner">Cleaner</option>
            <option value="vendor">Vendor</option>
          </select>
        </label>
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Holder role
          <input
            data-bot="key-checkout-holder"
            value={holder}
            maxLength={HOLDER_LIMIT}
            autoComplete="off"
            placeholder="Role on the property"
            onChange={(event) => setHolder(event.target.value)}
            className={field}
          />
        </label>
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Due back
          <input
            data-bot="key-checkout-due"
            type="date"
            value={due}
            onChange={(event) => setDue(event.target.value)}
            className={field}
          />
        </label>
        <div className="flex items-end">
          <button type="submit" data-bot="key-checkout" className={chipOn}>
            Check out
          </button>
        </div>
      </form>
    </article>
  );
}

export function KeyCustodyDesk({ hideLindon = false, todayIso }: KeyCustodyDeskProps) {
  const today = resolveKeyToday(todayIso);
  const [assets, setAssets] = React.useState<KeyAsset[]>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [status, setStatus] = React.useState<KeyStatusFilter>('all');
  const [alert, setAlert] = React.useState<KeyAlertFilter>('all');
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon));
  const [notice, setNotice] = React.useState('');
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);

  const houses = visibleKeyHouses(hideLindon);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const draftKinds = kindsForHouse(draft.house);
  const activeKind = draftKinds.includes(draft.kind) ? draft.kind : (draftKinds[0] ?? 'entry_backup_key');
  const checkoutDraft = draft.custodyStatus === 'checked_out_cleaner' || draft.custodyStatus === 'checked_out_vendor';

  const kpis = React.useMemo(() => keyCustodyKpis(assets, { hideLindon, todayIso: today }), [assets, hideLindon, today]);
  const bars = React.useMemo(() => keyHouseBars(assets, { hideLindon, todayIso: today }), [assets, hideLindon, today]);
  const rows = React.useMemo(
    () => keyRows(assets, { hideLindon, todayIso: today, house: activeHouse, custodyStatus: status, alert }),
    [assets, hideLindon, today, activeHouse, status, alert],
  );
  const brief = React.useMemo(
    () => buildKeyAuditBrief(assets, { hideLindon, todayIso: today, house: activeHouse, custodyStatus: status, alert }),
    [assets, hideLindon, today, activeHouse, status, alert],
  );
  const gap = React.useMemo(
    () => starterGap(assets, { hideLindon, house: activeHouse }),
    [assets, hideLindon, activeHouse],
  );

  React.useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    skipSave.current = true;
    setAssets(readInitial(hideLindon));
    setHouse('all');
    setStatus('all');
    setAlert('all');
    setDraft(blankDraft(hideLindon));
    setNotice('');
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveKeyCustody(window.localStorage, assets, { hideLindon });
  }, [assets, hideLindon]);

  function apply(result: KeyResult, success: string) {
    if (!result.ok) {
      setNotice(keyRefusalMessage(result.reason));
      return false;
    }
    setAssets(result.assets);
    setNotice(success);
    return true;
  }

  function onLoad(id: KeyHouseId) {
    const result = applyKeyPack(assets, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(keyRefusalMessage(result.reason));
      return;
    }
    setAssets(result.assets);
    setNotice(result.added === 0 ? `${HOUSE_SHORT[id]} starter pack is already loaded.` : `Loaded ${result.added} ${HOUSE_SHORT[id]} keys into the owner safe.`);
  }

  function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = apply(
      saveKeyAsset(
        assets,
        {
          house: draft.house,
          kind: activeKind,
          label: draft.label,
          note: draft.note,
          custodyStatus: draft.custodyStatus,
          holderLabel: checkoutDraft ? draft.holderLabel : '',
          dueBackIso: checkoutDraft ? draft.dueBackIso : '',
        },
        { hideLindon, todayIso: today },
      ),
      'Added the physical asset.',
    );
    if (ok) setDraft((current) => ({ ...current, label: '', note: '', holderLabel: '', dueBackIso: '' }));
  }

  function onNote(id: string, note: string) {
    const current = assets.find((asset) => asset.id === id);
    if (!current) return;
    apply(
      saveKeyAsset(
        assets,
        { ...current, note },
        { hideLindon, todayIso: today },
      ),
      'Saved the custody note.',
    );
  }

  function onLockbox(id: string) {
    const current = assets.find((asset) => asset.id === id);
    if (!current) return;
    apply(
      saveKeyAsset(
        assets,
        { ...current, custodyStatus: 'on_site_lockbox', holderLabel: '', dueBackIso: '' },
        { hideLindon, todayIso: today },
      ),
      'Moved custody to the on-site lockbox.',
    );
  }

  function onCheckout(id: string, checkout: KeyCheckout): boolean {
    return apply(checkOutKey(assets, id, checkout, { hideLindon, todayIso: today }), 'Checked the key out.');
  }

  async function onCopy() {
    const node = briefRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setNotice('Copied the security and rekey audit brief.');
    } catch {
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The brief is selected in the box.');
    }
  }

  function onCsv() {
    download(
      `uml-key-custody-${today}.csv`,
      'text/csv;charset=utf-8',
      exportKeysCsv(assets, { hideLindon, todayIso: today, house: activeHouse, custodyStatus: status, alert }),
    );
    setNotice('Downloaded the key custody CSV for this view.');
  }

  function onJson() {
    download(
      `uml-key-custody-${today}.json`,
      'application/json',
      exportKeysJson(assets, { hideLindon, todayIso: today, house: activeHouse, custodyStatus: status, alert }),
    );
    setNotice('Downloaded the key custody JSON for this view.');
  }

  const plotW = CHART_W - PAD_X * 2;
  const plotH = CHART_H - PAD_TOP - PAD_BOTTOM;
  const groupW = plotW / Math.max(bars.length, 1);
  const barW = Math.min(18, groupW * 0.22);
  const baseline = PAD_TOP + plotH;
  const maxBar = Math.max(1, ...bars.map((bar) => Math.max(bar.attention, bar.accounted)));

  return (
    <section
      data-bot="key-custody-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-houses={houses.join(',')}
      data-empty={assets.length === 0 ? 'yes' : 'no'}
      className="rounded-3xl p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Owner physical key, garage remote, lockbox backup, and custody audit desk"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner operations</p>
          <h2 className="font-display mt-1 flex items-center gap-2 text-3xl text-[var(--uml-ink)]">
            <KeyRound aria-hidden="true" className="h-7 w-7 text-[var(--uml-gold)]" />
            Key custody audit
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{keyDeskLead(hideLindon)}</p>
        </div>
      </header>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {houses.map((id) => (
          <p key={id} data-bot="key-house-fact" data-house={id} className="text-sm leading-6 text-[var(--uml-muted)]">
            {houseKeyFact(id)}
          </p>
        ))}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" data-bot="key-kpis">
        <Kpi label="Keys" value={String(kpis.assets)} detail="Visible houses" kpi="assets" />
        <Kpi label="Rekey alerts" value={String(kpis.rekeyAlerts)} detail="Missing keys" kpi="rekey" />
        <Kpi label="Overdue returns" value={String(kpis.overdueReturns)} detail="Past the due day" kpi="overdue" />
        <Kpi label="Needs 90-day audit" value={String(kpis.auditDue)} detail="Blank or stale check" kpi="audit" />
        <Kpi label="Accounted for" value={String(kpis.accountedFor)} detail="Inside 90 days" kpi="accounted" />
      </div>

      <div className="mt-6 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h3 className="font-display text-xl text-[var(--uml-ink)]">Per-house key custody</h3>
          <p className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            <span className="mr-3 inline-block h-2 w-2 rounded-full" style={{ background: 'var(--uml-gold)' }} />
            Needs a check
            <span className="mx-3 inline-block h-2 w-2 rounded-full" style={{ background: 'var(--uml-glacier)' }} />
            Accounted for
          </p>
        </div>
        <svg
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          className="mt-3 w-full"
          role="img"
          data-bot="key-custody-chart"
          aria-label="Per-house key custody chart"
        >
          <title>Per-house key custody. Gold bars need a rekey, a return, or a 90-day check. Glacier bars are accounted for.</title>
          <line x1={PAD_X} y1={baseline} x2={CHART_W - PAD_X} y2={baseline} stroke="var(--uml-line)" />
          {bars.map((bar, index) => {
            const attentionH = (bar.attention / maxBar) * plotH;
            const accountedH = (bar.accounted / maxBar) * plotH;
            const groupX = PAD_X + index * groupW;
            const goldX = groupX + groupW / 2 - barW - 3;
            const glacierX = groupX + groupW / 2 + 3;
            return (
              <HouseBar
                key={bar.house}
                bar={bar}
                goldX={goldX}
                glacierX={glacierX}
                barW={barW}
                baseline={baseline}
                attentionH={attentionH}
                accountedH={accountedH}
              />
            );
          })}
        </svg>
      </div>

      <div className="mt-6 flex flex-col gap-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="House">
          <FilterChip on={activeHouse === 'all'} onClick={() => setHouse('all')} bot="key-house" house="all">
            All
          </FilterChip>
          {houses.map((id) => (
            <FilterChip key={id} on={activeHouse === id} onClick={() => setHouse(id)} bot="key-house" house={id}>
              {HOUSE_LABEL[id]}
            </FilterChip>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Custody status">
          {STATUS_FILTERS.map((id) => (
            <FilterChip key={id} on={status === id} onClick={() => setStatus(id)} bot="key-status" status={id}>
              {STATUS_FILTER_LABEL[id]}
            </FilterChip>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Alert">
          {ALERT_FILTERS.map((id) => (
            <FilterChip key={id} on={alert === id} onClick={() => setAlert(id)} bot="key-alert" alert={id}>
              {ALERT_LABEL[id]}
            </FilterChip>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {houses.map((id) => (
          <button key={id} type="button" data-bot="key-load-starter" data-house={id} className={chipOn} onClick={() => onLoad(id)}>
            Load {HOUSE_SHORT[id]} starter pack
          </button>
        ))}
        <button type="button" data-bot="key-copy-brief" onClick={() => void onCopy()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy Security & Rekey Audit Brief
        </button>
        <button type="button" data-bot="key-export-csv" onClick={onCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download CSV
        </button>
        <button type="button" data-bot="key-export-json" onClick={onJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download JSON
        </button>
      </div>

      {notice ? (
        <p data-bot="key-notice" className="mt-4 text-sm text-[var(--uml-glacier)]" role="status">
          {notice}
        </p>
      ) : null}

      <label className="mt-4 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="key-audit-brief">
        Security and rekey audit brief
        <textarea
          id="key-audit-brief"
          ref={briefRef}
          data-bot="key-audit-brief"
          readOnly
          value={brief}
          rows={Math.min(16, Math.max(8, brief.split('\n').length))}
          className="mt-2 max-h-72 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 font-mono text-xs leading-5 text-[var(--uml-ink)]"
        />
      </label>

      {gap.length > 0 ? (
        <div className="mt-6" data-bot="key-starter-preview">
          <h3 className="font-display text-xl text-[var(--uml-ink)]">Starter pack not loaded yet</h3>
          <p className="mt-1 text-sm text-[var(--uml-muted)]">Names only. They stay off the log until you load the house.</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {gap.map((starter) => (
              <li
                key={starter.id}
                data-bot="key-starter"
                data-house={starter.house}
                data-kind={starter.kind}
                data-id={starter.id}
                className="rounded-xl border border-[var(--uml-line)] px-3 py-2 text-sm text-[var(--uml-ink)]"
              >
                <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                  {HOUSE_SHORT[starter.house]} · {KIND_LABEL[starter.kind]}
                </span>
                <span className="mt-1 block">{starter.label}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <form data-bot="key-add-form" onSubmit={onCreate} className="mt-6 rounded-2xl border border-[var(--uml-line)] p-4">
        <h3 className="font-display text-xl text-[var(--uml-ink)]">Add physical asset</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            House
            <select
              data-bot="key-draft-house"
              value={draft.house}
              onChange={(event) => {
                if (!isKeyHouse(event.target.value)) return;
                const next = event.target.value;
                const nextKinds = kindsForHouse(next);
                setDraft((current) => ({
                  ...current,
                  house: next,
                  kind: nextKinds.includes(current.kind) ? current.kind : (nextKinds[0] ?? 'entry_backup_key'),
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
              data-bot="key-draft-kind"
              value={activeKind}
              onChange={(event) => {
                if (!isKeyKind(event.target.value) || !kindAllowed(draft.house, event.target.value)) return;
                const next = event.target.value;
                setDraft((current) => ({ ...current, kind: next }));
              }}
              className={field}
            >
              {draftKinds.map((kind) => (
                <option key={kind} value={kind}>
                  {KIND_LABEL[kind]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
            Asset label
            <input
              data-bot="key-draft-label"
              value={draft.label}
              maxLength={LABEL_LIMIT}
              autoComplete="off"
              placeholder="Physical asset name"
              onChange={(event) => setDraft((current) => ({ ...current, label: event.target.value }))}
              className={field}
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Custody status
            <select
              data-bot="key-draft-status"
              value={draft.custodyStatus}
              onChange={(event) => {
                if (!isCustodyStatus(event.target.value)) return;
                const next = event.target.value;
                setDraft((current) => ({ ...current, custodyStatus: next }));
              }}
              className={field}
            >
              {CUSTODY_STATUSES.map((id) => (
                <option key={id} value={id}>
                  {STATUS_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Custody note
            <input
              data-bot="key-draft-note"
              value={draft.note}
              maxLength={NOTE_LIMIT}
              autoComplete="off"
              placeholder="Custody note"
              onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))}
              className={field}
            />
          </label>
          {checkoutDraft ? (
            <>
              <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                Holder role
                <input
                  data-bot="key-draft-holder"
                  value={draft.holderLabel}
                  maxLength={HOLDER_LIMIT}
                  autoComplete="off"
                  placeholder="Role on the property"
                  onChange={(event) => setDraft((current) => ({ ...current, holderLabel: event.target.value }))}
                  className={field}
                />
              </label>
              <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                Due back
                <input
                  data-bot="key-draft-due"
                  type="date"
                  value={draft.dueBackIso}
                  onChange={(event) => setDraft((current) => ({ ...current, dueBackIso: event.target.value }))}
                  className={field}
                />
              </label>
            </>
          ) : null}
        </div>
        <button type="submit" data-bot="key-add-asset" className={`${chipOn} mt-4`}>
          Add physical asset
        </button>
      </form>

      {rows.length === 0 ? (
        <p data-bot="key-empty" className="mt-6 text-sm text-[var(--uml-muted)]">
          {assets.length === 0
            ? 'No physical keys are on this desk yet. Load a starter pack for a house you can see.'
            : 'Nothing in this view.'}
        </p>
      ) : (
        <div className="mt-6 grid gap-3">
          {rows.map((asset) => (
            <KeyCard
              key={asset.id}
              asset={asset}
              onReturn={(id) => apply(returnKeyToSafe(assets, id, { hideLindon, todayIso: today }), 'Returned the key to the owner safe.')}
              onVerify={(id) => apply(verifyKeyToday(assets, id, { hideLindon, todayIso: today }), 'Verified the key today.')}
              onMissing={(id) => apply(flagKeyMissing(assets, id, { hideLindon, todayIso: today }), 'Flagged the key missing.')}
              onLockbox={onLockbox}
              onRemove={(id) => apply(removeKeyAsset(assets, id, { hideLindon, todayIso: today }), 'Removed the key from the desk.')}
              onCheckout={onCheckout}
              onNote={onNote}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function HouseBar({
  bar,
  goldX,
  glacierX,
  barW,
  baseline,
  attentionH,
  accountedH,
}: {
  bar: HouseKeyBar;
  goldX: number;
  glacierX: number;
  barW: number;
  baseline: number;
  attentionH: number;
  accountedH: number;
}) {
  return (
    <g data-bot="key-custody-bar" data-house={bar.house} data-attention={bar.attention} data-accounted={bar.accounted}>
      <rect x={goldX} y={baseline - attentionH} width={barW} height={attentionH} rx={3} fill="var(--uml-gold)">
        <title>{`${bar.short} needs a check: ${bar.attention}`}</title>
      </rect>
      <rect x={glacierX} y={baseline - accountedH} width={barW} height={accountedH} rx={3} fill="var(--uml-glacier)">
        <title>{`${bar.short} accounted for: ${bar.accounted}`}</title>
      </rect>
      <text x={(goldX + glacierX + barW) / 2} y={CHART_H - 12} textAnchor="middle" fontSize="12" fill="var(--uml-muted)">
        {bar.short}
      </text>
    </g>
  );
}
