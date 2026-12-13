import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Copy, Download, Plus, Trash2 } from 'lucide-react';
import {
  CATEGORY_LABEL,
  HOUSE_LABEL,
  STATUS_LABEL,
  assetTemplates,
  assetsToCsv,
  assetsToJson,
  buildRegister,
  categoriesForHouse,
  categoryFit,
  loadLedger,
  maintenanceSummary,
  refusalMessage,
  removeAsset,
  resolveToday,
  saveLedger,
  upsertAsset,
  visibleHouses,
  warrantyAlerts,
  warrantySummary,
  type AssetCategory,
  type AssetHouseId,
  type AssetRecord,
  type AssetTemplate,
  type WarrantyStatus,
} from '../lib/asset-warranty';

/**
 * Owner desk for house equipment and warranties.
 * Alpine Pine and Fresh Snow both come from `--uml-*` tokens.
 * Plates stay blank until the owner types them. Lindon stays off a partner desk.
 */

const chipIdle = 'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn = 'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const field = 'w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)] outline-none';
const rowClass = 'flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4';

const COUNTERS: { status: WarrantyStatus; bot: string; label: string }[] = [
  { status: 'active', bot: 'asset-count-active', label: 'Active' },
  { status: 'expiring_90d', bot: 'asset-count-expiring', label: 'Expiring' },
  { status: 'expired', bot: 'asset-count-expired', label: 'Expired' },
  { status: 'unrecorded', bot: 'asset-count-unrecorded', label: 'Not recorded' },
];

type FormState = {
  id: string;
  house: AssetHouseId;
  category: AssetCategory;
  templateId: string;
  label: string;
  brand: string;
  model: string;
  serial: string;
  purchasedOn: string;
  purchasePrice: string;
  warrantyEnds: string;
  notes: string;
};

const EMPTY_FORM: FormState = {
  id: '',
  house: 'river',
  category: 'hvac',
  templateId: '',
  label: '',
  brand: '',
  model: '',
  serial: '',
  purchasedOn: '',
  purchasePrice: '',
  warrantyEnds: '',
  notes: '',
};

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

function statusColor(status: WarrantyStatus): string {
  if (status === 'active') return 'var(--uml-success)';
  if (status === 'expiring_90d') return 'var(--uml-gold)';
  if (status === 'expired') return 'var(--uml-danger)';
  return 'var(--uml-muted)';
}

function withSlot(current: FormState, house: AssetHouseId, category: AssetCategory, templateId: string): FormState {
  const slots = assetTemplates(house).filter((item) => item.category === category);
  const template = slots.find((item) => item.id === templateId);
  const previous = assetTemplates(current.house).find((item) => item.id === current.templateId);
  const automatic = current.label.trim() === '' || current.label === previous?.label || current.label === CATEGORY_LABEL[current.category];
  return {
    ...current,
    house,
    category,
    templateId: template?.id ?? '',
    label: automatic ? (template?.label ?? CATEGORY_LABEL[category]) : current.label,
  };
}

function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={wide ? 'block sm:col-span-2' : 'block'}>
      <span className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

export function AssetWarrantyVault({ hideLindon = false, todayIso }: { hideLindon?: boolean; todayIso?: string }) {
  const today = resolveToday(todayIso);
  const [ledger, setLedger] = useState(() => (typeof window === 'undefined' ? { version: 1 as const, assets: [] } : loadLedger(window.localStorage, { hideLindon })));
  const [houseFilter, setHouseFilter] = useState<AssetHouseId | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<WarrantyStatus | 'all'>('all');
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [drawer, setDrawer] = useState(false);
  const [notice, setNotice] = useState('');
  const loadedFor = useRef(hideLindon);
  const summaryRef = useRef<HTMLTextAreaElement | null>(null);

  const houses = visibleHouses(hideLindon);
  const shownHouse: AssetHouseId | 'all' = hideLindon && houseFilter === 'lindon' ? 'all' : houseFilter;
  const drawerOpen = drawer && !(hideLindon && form.house === 'lindon');

  const summary = useMemo(
    () => warrantySummary(ledger, { hideLindon, today, house: shownHouse }),
    [ledger, hideLindon, today, shownHouse],
  );
  const register = useMemo(
    () => buildRegister(ledger, { hideLindon, today, house: shownHouse, status: statusFilter }),
    [ledger, hideLindon, today, shownHouse, statusFilter],
  );
  const alerts = useMemo(
    () => warrantyAlerts(ledger, { hideLindon, today, house: shownHouse }).filter((alert) => alert.status === 'expired' || alert.status === 'expiring_90d'),
    [ledger, hideLindon, today, shownHouse],
  );
  const summaryText = useMemo(
    () => maintenanceSummary(ledger, { hideLindon, today, house: shownHouse }),
    [ledger, hideLindon, today, shownHouse],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (loadedFor.current !== hideLindon) {
      loadedFor.current = hideLindon;
      setLedger(loadLedger(window.localStorage, { hideLindon }));
      setDrawer(false);
      setForm(EMPTY_FORM);
      setHouseFilter('all');
      setStatusFilter('all');
      return;
    }
    saveLedger(window.localStorage, ledger, { hideLindon });
  }, [ledger, hideLindon]);

  function openAdd(template?: AssetTemplate) {
    if (template && hideLindon && template.house === 'lindon') return;
    const house = template?.house ?? (shownHouse === 'all' ? 'river' : shownHouse);
    const category = template?.category ?? categoriesForHouse(house)[0] ?? 'hvac';
    const preferred = template?.id ?? assetTemplates(house).find((item) => item.category === category)?.id ?? '';
    setForm(withSlot({ ...EMPTY_FORM }, house, category, preferred));
    setNotice('');
    setDrawer(true);
  }

  function openEdit(asset: AssetRecord) {
    if (hideLindon && asset.house === 'lindon') return;
    setForm({
      id: asset.id,
      house: asset.house,
      category: asset.category,
      templateId: asset.templateId ?? '',
      label: asset.label,
      brand: asset.brand,
      model: asset.model,
      serial: asset.serial,
      purchasedOn: asset.purchasedOn,
      purchasePrice: asset.purchasePrice === null ? '' : String(asset.purchasePrice),
      warrantyEnds: asset.warrantyEnds,
      notes: asset.notes,
    });
    setNotice('');
    setDrawer(true);
  }

  function moveHouse(house: AssetHouseId) {
    const allowed = categoriesForHouse(house);
    const category = allowed.includes(form.category) ? form.category : (allowed[0] ?? 'hvac');
    const slotList = assetTemplates(house).filter((item) => item.category === category);
    const capped = categoryFit(house, category).capped;
    const templateId = slotList.some((item) => item.id === form.templateId) ? form.templateId : capped ? (slotList[0]?.id ?? '') : '';
    setForm((current) => withSlot(current, house, category, templateId));
  }

  function onRemove(id: string) {
    setLedger(removeAsset(ledger, id, { hideLindon }));
    if (form.id === id) {
      setDrawer(false);
      setForm(EMPTY_FORM);
    }
    setNotice('Removed on this browser.');
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const result = upsertAsset(
      ledger,
      {
        id: form.id || undefined,
        house: form.house,
        category: form.category,
        templateId: form.templateId,
        label: form.label,
        brand: form.brand,
        model: form.model,
        serial: form.serial,
        purchasedOn: form.purchasedOn,
        purchasePrice: form.purchasePrice,
        warrantyEnds: form.warrantyEnds,
        notes: form.notes,
      },
      { hideLindon, at: new Date().toISOString() },
    );
    if (!result.ok) {
      setNotice(refusalMessage(result.reason));
      return;
    }
    setLedger(result.ledger);
    setDrawer(false);
    setForm(EMPTY_FORM);
    setNotice('Saved on this browser.');
  }

  async function copySummary() {
    const node = summaryRef.current;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(summaryText);
      setNotice('Summary copied.');
    } catch {
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The summary is selected below.');
    }
  }

  const exportQuery = { hideLindon, today, house: shownHouse };
  const slots = assetTemplates(form.house).filter((item) => item.category === form.category);
  const selected = slots.find((item) => item.id === form.templateId);
  const grounds = selected?.grounds || categoryFit(form.house, form.category).grounds;
  const capped = categoryFit(form.house, form.category).capped;
  const houseList = houses.map((house) => HOUSE_LABEL[house]).join(', ');

  return (
    <section
      data-bot="asset-warranty-vault"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-house-filter={shownHouse}
      data-status-filter={statusFilter}
      className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Asset and warranty register"
    >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner desk</p>
          <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)]">Asset and warranty register</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">
            {houseList}. Plates stay blank until you enter them.
            {hideLindon ? ' Lindon records remain stored for the owner.' : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" data-bot="asset-copy-summary" className={chipIdle} onClick={() => void copySummary()}>
            <Copy className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Copy summary
          </button>
          <button
            type="button"
            data-bot="asset-export-csv"
            className={chipIdle}
            onClick={() => download('utah-mountain-luxury-assets.csv', 'text/csv;charset=utf-8', assetsToCsv(ledger, exportQuery))}
          >
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            CSV
          </button>
          <button
            type="button"
            data-bot="asset-export-json"
            className={chipIdle}
            onClick={() => download('utah-mountain-luxury-assets.json', 'application/json', assetsToJson(ledger, exportQuery))}
          >
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            JSON
          </button>
        </div>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4" data-bot="asset-status-summary">
        {COUNTERS.map((item) => (
          <button
            key={item.status}
            type="button"
            data-bot={item.bot}
            data-count={summary[item.status]}
            aria-pressed={statusFilter === item.status}
            className={`${statusFilter === item.status ? chipOn : chipIdle} px-4 py-3 text-left`}
            onClick={() => setStatusFilter((current) => (current === item.status ? 'all' : item.status))}
          >
            <span className="block font-display text-2xl normal-case tracking-normal" style={{ color: statusColor(item.status) }}>
              {summary[item.status]}
            </span>
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2" data-bot="asset-house-filters">
        <button
          type="button"
          data-bot="asset-filter-house-all"
          className={shownHouse === 'all' ? chipOn : chipIdle}
          aria-pressed={shownHouse === 'all'}
          onClick={() => setHouseFilter('all')}
        >
          All
        </button>
        {houses.map((house) => (
          <button
            key={house}
            type="button"
            data-bot={`asset-filter-house-${house}`}
            data-house={house}
            className={shownHouse === house ? chipOn : chipIdle}
            aria-pressed={shownHouse === house}
            onClick={() => setHouseFilter(house)}
          >
            {HOUSE_LABEL[house]}
          </button>
        ))}
      </div>

      <div className="mt-5" data-bot="asset-alerts" data-count={alerts.length}>
        <p className="text-sm text-[var(--uml-muted)]">
          {alerts.length === 0 ? 'No warranty is expired or inside 90 days.' : `${alerts.length} warranties need a look.`}
        </p>
        {alerts.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {alerts.map((alert) => (
              <li
                key={alert.id}
                data-bot="asset-alert"
                data-id={alert.id}
                data-house={alert.house}
                data-status={alert.status}
                className="flex items-start justify-between gap-3 text-sm"
              >
                <span>
                  {alert.houseLabel} · {alert.label}
                </span>
                <span style={{ color: statusColor(alert.status) }}>{STATUS_LABEL[alert.status]}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-sm text-[var(--uml-muted)]" data-bot="asset-row-count">
          {register.length === 0 ? 'Nothing in this filter.' : `${register.length} rows`}
        </p>
        <button type="button" data-bot="asset-add" className={chipOn} onClick={() => openAdd()}>
          <Plus className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
          Add asset
        </button>
      </div>

      <div className="mt-3 space-y-3" data-bot="asset-register">
        {register.map((entry) => {
          if (entry.kind === 'open') {
            const template = entry.template;
            return (
              <article
                key={template.id}
                data-bot="asset-open"
                data-house={template.house}
                data-category={template.category}
                data-template={template.id}
                data-status="unrecorded"
                className={rowClass}
              >
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
                    {HOUSE_LABEL[template.house]} · {CATEGORY_LABEL[template.category]}
                  </p>
                  <h3 className="mt-1 text-lg">{template.label}</h3>
                  <p className="mt-1 text-sm text-[var(--uml-muted)]">{template.grounds}</p>
                  <p className="mt-2 text-sm" style={{ color: statusColor('unrecorded') }}>
                    Plate not entered yet
                  </p>
                </div>
                <button type="button" data-bot="asset-record" className={chipIdle} onClick={() => openAdd(template)}>
                  Record
                </button>
              </article>
            );
          }
          const asset = entry.asset;
          const plate = [asset.brand, asset.model].filter(Boolean).join(' ');
          return (
            <article
              key={asset.id}
              data-bot="asset-row"
              data-id={asset.id}
              data-house={asset.house}
              data-category={asset.category}
              data-status={entry.status}
              className={rowClass}
            >
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
                  {HOUSE_LABEL[asset.house]} · {CATEGORY_LABEL[asset.category]}
                </p>
                <h3 className="mt-1 text-lg">{asset.label}</h3>
                <p className="mt-1 text-sm text-[var(--uml-muted)]">
                  {[plate, asset.serial ? `Serial ${asset.serial}` : '', asset.warrantyEnds ? `Warranty ${asset.warrantyEnds}` : 'Warranty not recorded']
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <p className="mt-2 text-sm" style={{ color: statusColor(entry.status) }}>
                  {STATUS_LABEL[entry.status]}
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" data-bot="asset-edit" className={chipIdle} onClick={() => openEdit(asset)}>
                  Edit
                </button>
                <button type="button" data-bot="asset-remove" className={chipIdle} onClick={() => onRemove(asset.id)}>
                  <Trash2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                  Remove
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {drawerOpen ? (
        <form data-bot="asset-drawer" data-mode={form.id ? 'edit' : 'add'} className="mt-6 rounded-2xl border border-[var(--uml-line)] p-4" onSubmit={onSubmit} autoComplete="off">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-2xl">{form.id ? 'Edit asset' : 'Add asset'}</h3>
            <button
              type="button"
              data-bot="asset-drawer-close"
              className={chipIdle}
              onClick={() => {
                setDrawer(false);
                setForm(EMPTY_FORM);
              }}
            >
              Close
            </button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="House">
              <select id="asset-house" data-bot="asset-house" className={field} value={form.house} onChange={(event) => {
                const next = event.target.value as AssetHouseId;
                if (!houses.includes(next)) return;
                moveHouse(next);
              }}>
                {houses.map((house) => (
                  <option key={house} value={house}>{HOUSE_LABEL[house]}</option>
                ))}
              </select>
            </Field>
            <Field label="Category">
              <select id="asset-category" data-bot="asset-category" className={field} value={form.category} onChange={(event) => {
                const next = event.target.value as AssetCategory;
                if (!categoriesForHouse(form.house).includes(next)) return;
                const slotList = assetTemplates(form.house).filter((item) => item.category === next);
                const nextCapped = categoryFit(form.house, next).capped;
                const templateId = nextCapped ? (slotList[0]?.id ?? '') : '';
                setForm((current) => withSlot(current, current.house, next, templateId));
              }}>
                {categoriesForHouse(form.house).map((category) => (
                  <option key={category} value={category}>{CATEGORY_LABEL[category]}</option>
                ))}
              </select>
            </Field>
            <Field label="Piece" wide>
              <select id="asset-template" data-bot="asset-template" className={field} value={form.templateId} onChange={(event) => {
                setForm((current) => withSlot(current, current.house, current.category, event.target.value));
              }}>
                {capped ? null : <option value="">Additional piece</option>}
                {slots.map((slot) => (
                  <option key={slot.id} value={slot.id}>{slot.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Name" wide>
              <input id="asset-label" data-bot="asset-label" className={field} value={form.label} onChange={(event) => setForm((current) => ({ ...current, label: event.target.value }))} />
            </Field>
            <Field label="Brand">
              <input id="asset-brand" data-bot="asset-brand" className={field} value={form.brand} placeholder="From the plate" onChange={(event) => setForm((current) => ({ ...current, brand: event.target.value }))} />
            </Field>
            <Field label="Model">
              <input id="asset-model" data-bot="asset-model" className={field} value={form.model} placeholder="From the plate" onChange={(event) => setForm((current) => ({ ...current, model: event.target.value }))} />
            </Field>
            <Field label="Serial">
              <input id="asset-serial" data-bot="asset-serial" className={field} value={form.serial} autoComplete="off" spellCheck={false} placeholder="From the plate" onChange={(event) => setForm((current) => ({ ...current, serial: event.target.value }))} />
            </Field>
            <Field label="Purchase price">
              <input id="asset-price" data-bot="asset-price" className={field} inputMode="decimal" value={form.purchasePrice} placeholder="Leave blank until you know it" onChange={(event) => setForm((current) => ({ ...current, purchasePrice: event.target.value }))} />
            </Field>
            <Field label="Purchased">
              <input id="asset-purchased-on" data-bot="asset-purchased-on" className={field} type="date" value={form.purchasedOn} onChange={(event) => setForm((current) => ({ ...current, purchasedOn: event.target.value }))} />
            </Field>
            <Field label="Warranty ends">
              <input id="asset-warranty-ends" data-bot="asset-warranty-ends" className={field} type="date" value={form.warrantyEnds} onChange={(event) => setForm((current) => ({ ...current, warrantyEnds: event.target.value }))} />
            </Field>
            <Field label="Notes" wide>
              <textarea id="asset-notes" data-bot="asset-notes" className={field} rows={3} value={form.notes} placeholder="Service notes. Door codes, PINs, network passwords, and phone numbers are removed." onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} />
            </Field>
            <p className="text-sm text-[var(--uml-muted)] sm:col-span-2" data-bot="asset-grounds">{grounds}</p>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button type="submit" data-bot="asset-save" className={chipOn}>Save asset</button>
              {form.id ? (
                <button type="button" data-bot="asset-drawer-remove" className={chipIdle} onClick={() => onRemove(form.id)}>
                  <Trash2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                  Remove
                </button>
              ) : null}
            </div>
          </div>
        </form>
      ) : null}

      <p role="status" data-bot="asset-notice" className="mt-3 min-h-5 text-sm text-[var(--uml-gold)]">{notice}</p>
      <textarea
        ref={summaryRef}
        readOnly
        value={summaryText}
        data-bot="asset-summary"
        aria-label="Maintenance summary"
        className="mt-4 h-48 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 text-sm leading-6 text-[var(--uml-ink)]"
      />
    </section>
  );
}
