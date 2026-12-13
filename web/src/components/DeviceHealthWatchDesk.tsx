/**
 * Side 1 owner desk for smart-lock, HVAC, network, spa, and safety-device service dates.
 *
 * Alpine Pine is the dark theme on :root. Fresh Snow is the light theme on
 * html[data-theme="snow"]. Both read the same --uml-* tokens.
 * A partner session passes hideLindon and never sees Lindon rows. Service dates
 * stay blank until someone records them. Notes drop door codes, PINs, network
 * secrets, and phone numbers. This desk does not invent a charge level.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ClipboardCopy, Download } from 'lucide-react';
import {
  CATEGORY_LABEL,
  DEVICE_CATEGORIES,
  DEVICE_STATUSES,
  HOUSE_LABEL,
  STATUS_LABEL,
  applyHouseStarter,
  categoryAllowed,
  defaultServiceCycleDays,
  deviceSummary,
  deviceTemplates,
  emptyLedger,
  exportDevicesCsv,
  exportDevicesJson,
  listDevices,
  loadLedger,
  logServicedToday,
  refusalMessage,
  removeDevice,
  saveLedger,
  containsDeviceSecret,
  starterGap,
  technicianChecklist,
  upsertDevice,
  visibleHouses,
  type DeviceCategory,
  type DeviceHouseId,
  type DeviceLedger,
  type DeviceRefusal,
  type DeviceStatus,
  type WatchedDevice,
} from '../lib/device-health';

export type DeviceHealthWatchDeskProps = {
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="device-health-watch-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="device-health-watch-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="device-health-watch-desk"] *,
  [data-bot="device-health-watch-desk"] *::before,
  [data-bot="device-health-watch-desk"] *::after {
    transition: none !important;
    animation: none !important;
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

function readInitial(hideLindon: boolean): DeviceLedger {
  if (typeof window === 'undefined') return emptyLedger();
  return loadLedger(window.localStorage, { hideLindon });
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

function houseList(labels: readonly string[]): string {
  if (labels.length <= 1) return labels[0] ?? '';
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.slice(0, -1).join(', ')}, and ${labels[labels.length - 1]}`;
}

function countClass(status: DeviceStatus | 'total'): string {
  if (status === 'overdue') return 'text-[var(--uml-danger)]';
  if (status === 'due_soon') return 'text-[var(--uml-gold)]';
  if (status === 'healthy') return 'text-[var(--uml-success)]';
  if (status === 'unrecorded') return 'text-[var(--uml-muted)]';
  return 'text-[var(--uml-ink)]';
}

function statusClass(status: DeviceStatus): string {
  if (status === 'overdue') return 'border-[var(--uml-danger)] text-[var(--uml-danger)]';
  if (status === 'due_soon') return 'border-[var(--uml-gold)] text-[var(--uml-gold)]';
  if (status === 'healthy') return 'border-[var(--uml-success)] text-[var(--uml-success)]';
  return 'border-[var(--uml-line)] text-[var(--uml-muted)]';
}

function timingLine(device: WatchedDevice): string {
  if (device.status === 'unrecorded' || device.daysRemaining == null) return 'Service date not recorded';
  if (device.daysRemaining < 0) {
    const late = Math.abs(device.daysRemaining);
    return late === 1 ? 'Overdue by 1 day' : `Overdue by ${late} days`;
  }
  if (device.daysRemaining === 0) return 'Due today';
  if (device.daysRemaining === 1) return 'Due in 1 day';
  return `${device.daysRemaining} days remaining`;
}

function NoteField({ device, onCommit }: { device: WatchedDevice; onCommit: (value: string) => void }) {
  const [value, setValue] = useState(device.notes);
  useEffect(() => {
    setValue(device.notes);
  }, [device.id, device.notes]);
  return (
    <label className="mt-3 block text-xs text-[var(--uml-muted)]" htmlFor={`device-note-${device.id}`}>
      Note
      <textarea
        id={`device-note-${device.id}`}
        data-bot={`device-health-note-${device.id}`}
        value={value}
        rows={2}
        maxLength={600}
        autoComplete="off"
        className={field}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => {
          if (value.replace(/\s+/g, ' ').trim() === device.notes) return;
          onCommit(value);
        }}
      />
    </label>
  );
}

function CycleField({ device, onCommit }: { device: WatchedDevice; onCommit: (value: string) => void }) {
  const [value, setValue] = useState(String(device.serviceCycleDays));
  useEffect(() => {
    setValue(String(device.serviceCycleDays));
  }, [device.id, device.serviceCycleDays]);
  return (
    <label className="block text-xs text-[var(--uml-muted)]" htmlFor={`device-cycle-${device.id}`}>
      Service cycle, days
      <input
        id={`device-cycle-${device.id}`}
        data-bot={`device-health-cycle-${device.id}`}
        value={value}
        inputMode="numeric"
        autoComplete="off"
        className={field}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => {
          if (value.trim() === String(device.serviceCycleDays)) return;
          onCommit(value);
        }}
      />
    </label>
  );
}

export function DeviceHealthWatchDesk({ hideLindon = false, todayIso }: DeviceHealthWatchDeskProps) {
  const [ledger, setLedger] = useState<DeviceLedger>(() => readInitial(hideLindon));
  const [houseFilter, setHouseFilter] = useState<DeviceHouseId | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<DeviceCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<DeviceStatus | 'all'>('all');
  const [notice, setNotice] = useState('');
  const [draftHouse, setDraftHouse] = useState<DeviceHouseId>('river');
  const [draftCategory, setDraftCategory] = useState<DeviceCategory>('smart_lock');
  const [draftLabel, setDraftLabel] = useState('');
  const [draftLocation, setDraftLocation] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [draftCycle, setDraftCycle] = useState('');
  const hideRef = useRef(hideLindon);
  const skipSave = useRef(false);
  const listRef = useRef<HTMLTextAreaElement | null>(null);

  const houses = visibleHouses(hideLindon);
  const activeHouse: DeviceHouseId | 'all' = hideLindon && houseFilter === 'lindon' ? 'all' : houseFilter;
  const scopeHouses = activeHouse === 'all' ? houses : [activeHouse];
  const categoryChoices = DEVICE_CATEGORIES.filter((category) => scopeHouses.some((house) => categoryAllowed(house, category)));
  const activeCategory: DeviceCategory | 'all' =
    categoryFilter !== 'all' && !categoryChoices.includes(categoryFilter) ? 'all' : categoryFilter;
  const draftHouseSafe = houses.includes(draftHouse) ? draftHouse : 'river';
  const draftCategories = DEVICE_CATEGORIES.filter((category) => categoryAllowed(draftHouseSafe, category));
  const draftCategorySafe = draftCategories.includes(draftCategory) ? draftCategory : 'smart_lock';
  const clock = useMemo(() => ({ hideLindon, todayIso }), [hideLindon, todayIso]);
  const view = useMemo(
    () => ({ ...clock, house: activeHouse, category: activeCategory, status: statusFilter }),
    [clock, activeHouse, activeCategory, statusFilter],
  );
  const devices = useMemo(() => listDevices(ledger, view), [ledger, view]);
  const summary = useMemo(() => deviceSummary(ledger, view), [ledger, view]);
  const checklist = useMemo(() => technicianChecklist(ledger, view), [ledger, view]);
  const templates = useMemo(() => deviceTemplates({ hideLindon }), [hideLindon]);

  useEffect(() => {
    if (hideLindon && houseFilter === 'lindon') setHouseFilter('all');
  }, [hideLindon, houseFilter]);

  useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    skipSave.current = true;
    setLedger(readInitial(hideLindon));
  }, [hideLindon]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveLedger(window.localStorage, ledger, { hideLindon });
  }, [ledger, hideLindon]);

  function explain(reason: DeviceRefusal) {
    setNotice(refusalMessage(reason));
  }

  function onStarter(house: DeviceHouseId) {
    const result = applyHouseStarter(ledger, house, clock);
    if (!result.ok) {
      explain(result.reason);
      return;
    }
    setLedger(result.ledger);
    setNotice(
      result.added === 0
        ? `${HOUSE_LABEL[house]} is already on the watch.`
        : `Added ${result.added} ${HOUSE_LABEL[house]} devices. Service dates stay blank.`,
    );
  }

  function onLog(id: string) {
    const result = logServicedToday(ledger, id, clock);
    if (!result.ok) {
      explain(result.reason);
      return;
    }
    setLedger(result.ledger);
    setNotice('Service date recorded for today.');
  }

  function onRemove(id: string) {
    const result = removeDevice(ledger, id, clock);
    if (!result.ok) {
      explain(result.reason);
      return;
    }
    setLedger(result.ledger);
    setNotice('Removed from the watch.');
  }

  function onDate(device: WatchedDevice, value: string) {
    const result = upsertDevice(ledger, { ...device, lastServicedIso: value }, clock);
    if (!result.ok) {
      explain(result.reason);
      return;
    }
    setLedger(result.ledger);
    setNotice(value ? 'Service date updated.' : 'Service date cleared.');
  }

  function onCycle(device: WatchedDevice, value: string) {
    const result = upsertDevice(ledger, { ...device, serviceCycleDays: value }, clock);
    if (!result.ok) {
      explain(result.reason);
      return;
    }
    setLedger(result.ledger);
    setNotice('Service cycle updated.');
  }

  function onNote(device: WatchedDevice, value: string) {
    const result = upsertDevice(ledger, { ...device, notes: value }, clock);
    if (!result.ok || !result.device) {
      explain(result.ok ? 'label' : result.reason);
      return;
    }
    setLedger(result.ledger);
    setNotice(
      containsDeviceSecret(value)
        ? 'Codes, PINs, network secrets, and phone numbers stay off the watch.'
        : 'Note saved.',
    );
  }

  async function copyChecklist() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(checklist);
      setNotice('Copied the technician walk-through.');
    } catch {
      const node = listRef.current;
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The walk-through is selected in the box.');
    }
  }

  function exportCsv() {
    download('uml-device-health.csv', 'text/csv', exportDevicesCsv(ledger, view));
    setNotice('Exported the device CSV for this view.');
  }

  function exportJson() {
    download('uml-device-health.json', 'application/json', exportDevicesJson(ledger, view));
    setNotice('Exported the device JSON for this view.');
  }

  function onAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = upsertDevice(
      ledger,
      {
        house: draftHouseSafe,
        category: draftCategorySafe,
        label: draftLabel,
        location: draftLocation,
        notes: draftNote,
        serviceCycleDays: draftCycle.trim() === '' ? null : draftCycle,
        lastServicedIso: '',
      },
      clock,
    );
    if (!result.ok) {
      explain(result.reason);
      return;
    }
    setLedger(result.ledger);
    setDraftLabel('');
    setDraftLocation('');
    setDraftNote('');
    setDraftCycle('');
    setNotice('Added to the watch. The service date stays blank.');
  }

  return (
    <section
      data-bot="device-health-watch-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={summary.asOf}
      data-themes="alpine-pine fresh-snow"
      className="rounded-3xl p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Device health and battery watch"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner operations</p>
          <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)] sm:text-4xl">Device health and battery watch</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">
            {houseList(houses.map((house) => HOUSE_LABEL[house]))}. Locks, thermostats, network gear, and safety
            detectors, plus spa equipment, chargers, and septic gear only where that house has them. The watch starts
            empty. A service date is the battery record, and this desk does not invent a charge level.
          </p>
        </div>
        <p className="text-xs uppercase tracking-[0.16em] text-[var(--uml-muted)]" data-bot="device-health-as-of">
          As of {summary.asOf}
        </p>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" data-bot="device-health-summary" aria-label="Device health summary">
        <div data-bot="device-health-count-unrecorded" data-count={summary.unrecorded} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3">
          <p className={`font-display text-3xl ${countClass('unrecorded')}`}>{summary.unrecorded}</p>
          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">Not recorded</p>
        </div>
        <div data-bot="device-health-count-overdue" data-count={summary.overdue} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3">
          <p className={`font-display text-3xl ${countClass('overdue')}`}>{summary.overdue}</p>
          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">Overdue</p>
        </div>
        <div data-bot="device-health-count-due-soon" data-count={summary.due_soon} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3">
          <p className={`font-display text-3xl ${countClass('due_soon')}`}>{summary.due_soon}</p>
          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">Due soon</p>
        </div>
        <div data-bot="device-health-count-healthy" data-count={summary.healthy} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3">
          <p className={`font-display text-3xl ${countClass('healthy')}`}>{summary.healthy}</p>
          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">Healthy</p>
        </div>
        <div data-bot="device-health-count-total" data-count={summary.total} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3">
          <p className={`font-display text-3xl ${countClass('total')}`}>{summary.total}</p>
          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">On the watch</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
        <button type="button" data-bot="device-health-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouseFilter('all')}>
          All houses
        </button>
        {houses.map((house) => (
          <button
            key={house}
            type="button"
            data-bot={`device-health-house-${house}`}
            aria-pressed={activeHouse === house}
            className={activeHouse === house ? chipOn : chipIdle}
            onClick={() => setHouseFilter(house)}
          >
            {HOUSE_LABEL[house]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Category">
        <button type="button" data-bot="device-health-category-all" aria-pressed={activeCategory === 'all'} className={activeCategory === 'all' ? chipOn : chipIdle} onClick={() => setCategoryFilter('all')}>
          All gear
        </button>
        {categoryChoices.map((category) => (
          <button
            key={category}
            type="button"
            data-bot={`device-health-category-${category}`}
            aria-pressed={activeCategory === category}
            className={activeCategory === category ? chipOn : chipIdle}
            onClick={() => setCategoryFilter(category)}
          >
            {CATEGORY_LABEL[category]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Status">
        <button type="button" data-bot="device-health-status-all" aria-pressed={statusFilter === 'all'} className={statusFilter === 'all' ? chipOn : chipIdle} onClick={() => setStatusFilter('all')}>
          All dates
        </button>
        {DEVICE_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            data-bot={`device-health-status-${status}`}
            aria-pressed={statusFilter === status}
            className={statusFilter === status ? chipOn : chipIdle}
            onClick={() => setStatusFilter(status)}
          >
            {STATUS_LABEL[status]}
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" data-bot="device-health-copy-checklist" onClick={() => void copyChecklist()} className={`${chipOn} inline-flex items-center gap-2`}>
          <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy walk-through
        </button>
        <button type="button" data-bot="device-health-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          CSV
        </button>
        <button type="button" data-bot="device-health-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          JSON
        </button>
      </div>

      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="device-health-notice">
          {notice}
        </p>
      ) : null}

      <textarea
        ref={listRef}
        readOnly
        rows={8}
        value={checklist}
        aria-label="Technician walk-through checklist"
        data-bot="device-health-checklist"
        className="mt-4 max-h-64 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 font-sans text-sm leading-6 text-[var(--uml-ink)]"
      />

      <div className="mt-6" data-bot="device-health-starters">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">House starters</h3>
        <p className="mt-1 text-sm text-[var(--uml-muted)]">
          One click adds that house. Dates and notes stay blank until you record a service.
        </p>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          {houses.map((house) => {
            const rows = templates.filter((template) => template.house === house);
            const gap = starterGap(ledger, house, clock);
            return (
              <div key={house} data-bot={`device-health-starter-panel-${house}`} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">{HOUSE_LABEL[house]}</p>
                <button
                  type="button"
                  data-bot={`device-health-starter-${house}`}
                  data-count={gap.length}
                  className={`${chipOn} mt-3`}
                  onClick={() => onStarter(house)}
                >
                  {gap.length === 0 ? `${HOUSE_LABEL[house]} is on the watch` : `Add ${HOUSE_LABEL[house]}`}
                </button>
                <ul className="mt-3 space-y-1 text-sm text-[var(--uml-muted)]">
                  {rows.map((template) => (
                    <li key={template.id} data-bot={`device-health-template-${template.id}`}>
                      {template.label}
                      <span className="text-[var(--uml-gold)]"> · {template.location}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-6 space-y-3" data-bot="device-health-list" data-count={devices.length}>
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Watch</h3>
        {devices.length === 0 ? (
          <p className="text-sm text-[var(--uml-muted)]" data-bot="device-health-empty">
            {summary.total === 0
              ? 'Nothing on the watch yet. Add a house starter when you are ready. Service dates stay blank.'
              : 'Nothing in this view. Clear a filter to see the rest of the watch.'}
          </p>
        ) : (
          devices.map((device) => (
            <article
              key={device.id}
              data-bot="device-health-device"
              data-id={device.id}
              data-house={device.house}
              data-category={device.category}
              data-status={device.status}
              className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">
                    {device.houseLabel} · {device.categoryLabel}
                  </p>
                  <h4 className="mt-1 font-display text-2xl text-[var(--uml-ink)]">{device.label}</h4>
                  <p className="mt-1 text-sm text-[var(--uml-muted)]">{device.location}</p>
                </div>
                <p className={`rounded-full border px-3 py-1 text-[11px] uppercase tracking-[0.14em] ${statusClass(device.status)}`}>
                  {device.statusLabel}
                </p>
              </div>
              <p className="mt-3 text-sm text-[var(--uml-ink)]">{timingLine(device)}</p>
              <p className="text-sm text-[var(--uml-muted)]">Every {device.serviceCycleDays} days</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block text-xs text-[var(--uml-muted)]" htmlFor={`device-date-${device.id}`}>
                  Last serviced
                  <input
                    id={`device-date-${device.id}`}
                    data-bot={`device-health-date-${device.id}`}
                    type="date"
                    value={device.lastServicedIso}
                    autoComplete="off"
                    className={field}
                    onChange={(event) => onDate(device, event.target.value)}
                  />
                </label>
                <CycleField device={device} onCommit={(value) => onCycle(device, value)} />
              </div>
              <NoteField device={device} onCommit={(value) => onNote(device, value)} />
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" data-bot={`device-health-log-${device.id}`} className={chipOn} onClick={() => onLog(device.id)}>
                  Log serviced today
                </button>
                <button type="button" data-bot={`device-health-remove-${device.id}`} className={chipIdle} onClick={() => onRemove(device.id)}>
                  Remove
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      <form data-bot="device-health-add" className="mt-6 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4" onSubmit={onAdd}>
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Add a device</h3>
        <p className="mt-1 text-sm text-[var(--uml-muted)]">
          The service date stays blank. Standard cadence for this category is {defaultServiceCycleDays(draftCategorySafe)} days.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="device-health-house">
            House
            <select
              id="device-health-house"
              data-bot="device-health-field-house"
              value={draftHouseSafe}
              className={field}
              onChange={(event) => setDraftHouse(event.target.value as DeviceHouseId)}
            >
              {houses.map((house) => (
                <option key={house} value={house}>
                  {HOUSE_LABEL[house]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="device-health-category">
            Category
            <select
              id="device-health-category"
              data-bot="device-health-field-category"
              value={draftCategorySafe}
              className={field}
              onChange={(event) => setDraftCategory(event.target.value as DeviceCategory)}
            >
              {draftCategories.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY_LABEL[category]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="device-health-label">
            Name
            <input
              id="device-health-label"
              data-bot="device-health-field-label"
              value={draftLabel}
              maxLength={80}
              autoComplete="off"
              className={field}
              onChange={(event) => setDraftLabel(event.target.value)}
            />
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="device-health-location">
            Location
            <input
              id="device-health-location"
              data-bot="device-health-field-location"
              value={draftLocation}
              maxLength={80}
              autoComplete="off"
              className={field}
              onChange={(event) => setDraftLocation(event.target.value)}
            />
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="device-health-cycle">
            Service cycle, days
            <input
              id="device-health-cycle"
              data-bot="device-health-field-cycle"
              value={draftCycle}
              inputMode="numeric"
              placeholder="Leave blank for the standard cadence"
              autoComplete="off"
              className={field}
              onChange={(event) => setDraftCycle(event.target.value)}
            />
          </label>
        </div>
        <label className="mt-3 block text-xs text-[var(--uml-muted)]" htmlFor="device-health-notes">
          Note
          <textarea
            id="device-health-notes"
            data-bot="device-health-field-notes"
            value={draftNote}
            rows={3}
            maxLength={600}
            autoComplete="off"
            className={field}
            onChange={(event) => setDraftNote(event.target.value)}
          />
        </label>
        <button type="submit" data-bot="device-health-save" className={`${chipOn} mt-4`}>
          Add device
        </button>
      </form>
    </section>
  );
}
