/**
 * Side 1 owner desk for streaming TVs, guest-mode signouts, soundbar and HDMI
 * links, mesh nodes, and speed-test spot checks.
 *
 * Alpine Pine is the dark theme on :root. Fresh Snow is the light theme on
 * html[data-theme="snow"]. Both read the same --uml-* tokens.
 * A partner session passes hideLindon and never sees Lindon rows. Checks stay
 * blank until someone records them. Notes drop passwords, PINs, and amenities
 * that belong on a different house.
 */
import * as React from 'react';
import { Check, Copy, Download, RotateCcw, Trash2 } from 'lucide-react';
import {
  AV_KINDS,
  AV_SECURITY_REMINDER,
  HOUSE_FOCUS,
  HOUSE_LABEL,
  HOUSE_PILL,
  KIND_LABEL,
  READINESS_LABEL,
  addAvDevice,
  avRefusalMessage,
  createStarterState,
  deleteAvDevice,
  exportAvCsv,
  exportAvJson,
  formatAvChecklistText,
  kindsForHouse,
  listAvDevices,
  loadAvState,
  projectAvState,
  resetVisibleAv,
  resolveAvToday,
  saveAvState,
  scrubAvNote,
  setAvGuestMode,
  setAvNote,
  setAvSpeed,
  summarizeAv,
  verifyAvDevice,
  visibleAvHouses,
  type AvHouseId,
  type AvKind,
  type AvNetworkState,
  type AvReadiness,
  type AvWriteResult,
  type ListedAvDevice,
} from '../lib/av-network-desk';

export type AvNetworkDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="av-network-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="av-network-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="av-network-desk"] *,
  [data-bot="av-network-desk"] *::before,
  [data-bot="av-network-desk"] *::after {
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
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)] outline-none';
const actionBtn =
  'inline-flex items-center gap-1.5 rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.12em] text-[var(--uml-ink)]';

type HouseFilter = 'all' | AvHouseId;
type KindFilter = 'all' | AvKind;

type Draft = {
  house: AvHouseId;
  kind: AvKind;
  label: string;
  zone: string;
  notes: string;
};

function blankDraft(hideLindon: boolean): Draft {
  const house = visibleAvHouses(hideLindon)[0] ?? 'river';
  return { house, kind: 'smart_tv', label: '', zone: '', notes: '' };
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

function readinessClass(readiness: AvReadiness): string {
  if (readiness === 'ready') return 'border-[var(--uml-success)] text-[var(--uml-success)]';
  if (readiness === 'reset_needed') return 'border-[var(--uml-gold)] text-[var(--uml-gold)]';
  if (readiness === 'stale') return 'border-[var(--uml-danger)] text-[var(--uml-danger)]';
  return 'border-[var(--uml-line)] text-[var(--uml-muted)]';
}

function kpiClass(id: string): string {
  if (id === 'ready') return 'text-[var(--uml-success)]';
  if (id === 'reset') return 'text-[var(--uml-gold)]';
  if (id === 'stale') return 'text-[var(--uml-danger)]';
  if (id === 'unverified') return 'text-[var(--uml-muted)]';
  return 'text-[var(--uml-ink)]';
}

function NoteField({ notes, id, onCommit }: { notes: string; id: string; onCommit: (value: string) => boolean }) {
  const [value, setValue] = React.useState(notes);
  React.useEffect(() => {
    setValue(notes);
  }, [notes]);
  return (
    <label className="mt-3 block text-xs text-[var(--uml-muted)]" htmlFor={`av-note-${id}`}>
      Note
      <input
        id={`av-note-${id}`}
        data-bot={`av-note-${id}`}
        value={value}
        maxLength={400}
        autoComplete="off"
        className={field}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => {
          if (value === notes) return;
          if (!onCommit(value)) setValue(notes);
        }}
      />
    </label>
  );
}

function SpeedField({
  mbps,
  id,
  onCommit,
}: {
  mbps: number | null;
  id: string;
  onCommit: (value: string) => boolean;
}) {
  const shown = mbps == null ? '' : String(mbps);
  const [value, setValue] = React.useState(shown);
  React.useEffect(() => {
    setValue(shown);
  }, [shown]);
  return (
    <label className="mt-3 block text-xs text-[var(--uml-muted)]" htmlFor={`av-speed-${id}`}>
      Measured Mbps
      <input
        id={`av-speed-${id}`}
        data-bot={`av-speed-${id}`}
        value={value}
        inputMode="decimal"
        autoComplete="off"
        placeholder="Measured Mbps"
        className={field}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => {
          if (value.trim() === shown) return;
          if (!onCommit(value)) setValue(shown);
        }}
      />
    </label>
  );
}

/**
 * Owner streaming TV, guest Wi-Fi, and AV readiness desk.
 * Lindon drops out of the desk, the counts, and the exports when `hideLindon` is set.
 */
export function AvNetworkDesk({ hideLindon = false, todayIso }: AvNetworkDeskProps) {
  const today = resolveAvToday(todayIso);
  const [houseFilter, setHouseFilter] = React.useState<HouseFilter>('all');
  const [kindFilter, setKindFilter] = React.useState<KindFilter>('all');
  const [state, setState] = React.useState<AvNetworkState>(() => projectAvState(createStarterState(), { hideLindon }));
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon));
  const [message, setMessage] = React.useState('');

  React.useEffect(() => {
    setState(loadAvState(window.localStorage, { hideLindon }));
  }, [hideLindon]);

  const houses = visibleAvHouses(hideLindon);
  const activeHouse: HouseFilter = houseFilter !== 'all' && houses.includes(houseFilter) ? houseFilter : 'all';
  const kindChoices = kindsForHouse(draft.house);
  const activeKind: AvKind = kindChoices.includes(draft.kind) ? draft.kind : (kindChoices[0] ?? 'smart_tv');

  React.useEffect(() => {
    if (hideLindon && houseFilter === 'lindon') setHouseFilter('all');
  }, [hideLindon, houseFilter]);

  React.useEffect(() => {
    const allowedHouses = visibleAvHouses(hideLindon);
    setDraft((current) => {
      const house = allowedHouses.includes(current.house) ? current.house : (allowedHouses[0] ?? 'river');
      const allowed = kindsForHouse(house);
      const kind = allowed.includes(current.kind) ? current.kind : (allowed[0] ?? 'smart_tv');
      if (house === current.house && kind === current.kind) return current;
      return { ...current, house, kind };
    });
  }, [hideLindon]);

  const view = React.useMemo(() => ({ hideLindon, todayIso: today }), [hideLindon, today]);
  const summary = React.useMemo(
    () => summarizeAv(state, { ...view, house: activeHouse, kind: kindFilter }),
    [state, view, activeHouse, kindFilter],
  );
  const devices = React.useMemo(
    () => listAvDevices(state, { ...view, house: activeHouse, kind: kindFilter }),
    [state, view, activeHouse, kindFilter],
  );

  function commit(result: AvWriteResult): boolean {
    if (!result.ok) {
      setMessage(avRefusalMessage(result.reason));
      return false;
    }
    setState(projectAvState(result.state, { hideLindon }));
    saveAvState(window.localStorage, result.state, { hideLindon });
    setMessage('');
    return true;
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addAvDevice(
      state,
      { house: draft.house, kind: activeKind, label: draft.label, zone: draft.zone, notes: draft.notes },
      view,
    );
    if (!commit(result)) return;
    const scrubbed = scrubAvNote(draft.notes, draft.house);
    setDraft(blankDraft(hideLindon));
    setMessage(scrubbed === draft.notes.trim() ? 'Device added.' : 'Device added. Sensitive text was removed from the note.');
  }

  async function onCopy() {
    const text = formatAvChecklistText(state, view);
    try {
      if (!navigator.clipboard?.writeText) {
        setMessage('Clipboard is unavailable in this browser.');
        return;
      }
      await navigator.clipboard.writeText(text);
      setMessage('Checklist copied.');
    } catch {
      setMessage('Clipboard is unavailable in this browser.');
    }
  }

  function onReset() {
    const next = resetVisibleAv(state, { hideLindon });
    setState(projectAvState(next, { hideLindon }));
    saveAvState(window.localStorage, next, { hideLindon });
    setMessage(hideLindon ? 'River and Ranch checks reset.' : 'Visible checks reset.');
  }

  const kpis = [
    { id: 'total', label: 'Total Devices', value: summary.total },
    { id: 'ready', label: 'Ready', value: summary.ready },
    { id: 'reset', label: 'Guest-Mode Reset Needed', value: summary.resetNeeded },
    { id: 'stale', label: 'Stale >30d', value: summary.stale },
    { id: 'unverified', label: 'Unverified', value: summary.unverified },
  ] as const;

  const scope = hideLindon ? 'River and Ranch' : 'River, Ranch, and Lindon';

  return (
    <section
      data-bot="av-network-desk"
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      className="rounded-3xl p-5 sm:p-6"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-col gap-2">
        <p className="text-xs uppercase tracking-[0.16em] text-[var(--uml-gold)]">Owner desk</p>
        <h2 className="text-2xl font-semibold tracking-tight text-[var(--uml-ink)]">
          Streaming TV, guest Wi-Fi, and AV readiness
        </h2>
        <p className="text-sm text-[var(--uml-muted)]">
          {scope}. As of {today}. A check within 30 days is ready. Smart TVs also need a guest-mode signout.
          Older checks are stale. Blank checks stay unverified.
        </p>
        <p data-bot="av-security-reminder" className="text-sm text-[var(--uml-ink)]">
          {AV_SECURITY_REMINDER}
        </p>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        {kpis.map((kpi) => (
          <article key={kpi.id} className="rounded-2xl border border-[var(--uml-line)] px-3 py-3" data-kpi={kpi.id}>
            <p className="text-[0.68rem] uppercase tracking-[0.14em] text-[var(--uml-muted)]">{kpi.label}</p>
            <p className={`mt-1 text-2xl font-semibold ${kpiClass(kpi.id)}`}>{kpi.value}</p>
          </article>
        ))}
      </div>

      <div data-bot="av-turnover-card" className="mt-5 grid gap-3 md:grid-cols-2">
        {houses.map((house) => {
          const rows = listAvDevices(state, { ...view, house });
          const ready = rows.filter((row) => row.readiness === 'ready').length;
          return (
            <article key={house} className="rounded-2xl border border-[var(--uml-line)] px-4 py-3" data-turnover-house={house}>
              <h3 className="text-sm font-semibold text-[var(--uml-ink)]">{HOUSE_LABEL[house]}</h3>
              <p className="mt-1 text-xs leading-5 text-[var(--uml-muted)]">{HOUSE_FOCUS[house]}</p>
              <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[var(--uml-gold)]">
                {ready} of {rows.length} ready
              </p>
            </article>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
        <button type="button" className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouseFilter('all')}>
          All
        </button>
        {houses.map((house) => (
          <button
            key={house}
            type="button"
            className={activeHouse === house ? chipOn : chipIdle}
            onClick={() => setHouseFilter(house)}
          >
            {HOUSE_PILL[house]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Equipment kind">
        <button type="button" className={kindFilter === 'all' ? chipOn : chipIdle} onClick={() => setKindFilter('all')}>
          All kinds
        </button>
        {AV_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            className={kindFilter === kind ? chipOn : chipIdle}
            onClick={() => setKindFilter(kind)}
          >
            {KIND_LABEL[kind]}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={actionBtn} onClick={() => void onCopy()}>
          <Copy aria-hidden="true" size={14} />
          Copy Checklist
        </button>
        <button
          type="button"
          className={actionBtn}
          onClick={() => download('av-wifi-turnover.csv', 'text/csv;charset=utf-8', exportAvCsv(state, view))}
        >
          <Download aria-hidden="true" size={14} />
          Export CSV
        </button>
        <button
          type="button"
          className={actionBtn}
          onClick={() => download('av-wifi-turnover.json', 'application/json', exportAvJson(state, view))}
        >
          <Download aria-hidden="true" size={14} />
          Export JSON
        </button>
        <button type="button" className={actionBtn} onClick={onReset}>
          <RotateCcw aria-hidden="true" size={14} />
          Reset Visible
        </button>
      </div>

      {message ? (
        <p role="status" className="mt-3 text-sm text-[var(--uml-ink)]">
          {message}
        </p>
      ) : null}

      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        {devices.length === 0 ? (
          <p className="text-sm text-[var(--uml-muted)]">No devices in this filter.</p>
        ) : (
          devices.map((device) => (
            <DeviceCard
              key={device.id}
              device={device}
              onVerify={() => commit(verifyAvDevice(state, device.id, view))}
              onGuestMode={(reset) => commit(setAvGuestMode(state, device.id, reset, view))}
              onSpeed={(value) => commit(setAvSpeed(state, device.id, value, view))}
              onNote={(value) => commit(setAvNote(state, device.id, value, view))}
              onDelete={() => commit(deleteAvDevice(state, device.id, view))}
            />
          ))
        )}
      </div>

      <form data-bot="av-add-device" className="mt-6 rounded-2xl border border-[var(--uml-line)] p-4" onSubmit={onAdd}>
        <h3 className="text-sm font-semibold text-[var(--uml-ink)]">Add Device</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs text-[var(--uml-muted)]">
            House
            <select
              className={field}
              value={draft.house}
              onChange={(event) => {
                const house = event.target.value as AvHouseId;
                const allowed = kindsForHouse(house);
                setDraft((current) => ({
                  ...current,
                  house,
                  kind: allowed.includes(current.kind) ? current.kind : (allowed[0] ?? 'smart_tv'),
                }));
              }}
            >
              {houses.map((house) => (
                <option key={house} value={house}>
                  {HOUSE_LABEL[house]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-[var(--uml-muted)]">
            Kind
            <select
              className={field}
              value={activeKind}
              onChange={(event) => setDraft((current) => ({ ...current, kind: event.target.value as AvKind }))}
            >
              {kindChoices.map((kind) => (
                <option key={kind} value={kind}>
                  {KIND_LABEL[kind]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-[var(--uml-muted)]">
            Name
            <input
              className={field}
              value={draft.label}
              maxLength={80}
              autoComplete="off"
              required
              onChange={(event) => setDraft((current) => ({ ...current, label: event.target.value }))}
            />
          </label>
          <label className="block text-xs text-[var(--uml-muted)]">
            Zone
            <input
              className={field}
              value={draft.zone}
              maxLength={60}
              autoComplete="off"
              onChange={(event) => setDraft((current) => ({ ...current, zone: event.target.value }))}
            />
          </label>
        </div>
        <label className="mt-3 block text-xs text-[var(--uml-muted)]">
          Note
          <input
            className={field}
            value={draft.notes}
            maxLength={400}
            autoComplete="off"
            onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
          />
        </label>
        <button type="submit" className={`${actionBtn} mt-4`}>
          Add Device
        </button>
      </form>
    </section>
  );
}

function DeviceCard({
  device,
  onVerify,
  onGuestMode,
  onSpeed,
  onNote,
  onDelete,
}: {
  device: ListedAvDevice;
  onVerify: () => boolean;
  onGuestMode: (reset: boolean) => boolean;
  onSpeed: (value: string) => boolean;
  onNote: (value: string) => boolean;
  onDelete: () => boolean;
}) {
  return (
    <article
      data-bot={`av-device-${device.id}`}
      data-house={device.house}
      data-kind={device.kind}
      data-readiness={device.readiness}
      className="flex flex-col rounded-2xl border border-[var(--uml-line)] p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-[var(--uml-ink)]">{device.label}</h3>
          <p className="mt-1 text-xs text-[var(--uml-muted)]">
            {device.houseLabel} · {device.zone} · {device.kindLabel}
          </p>
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-1 text-[0.68rem] uppercase tracking-[0.12em] ${readinessClass(device.readiness)}`}>
          {READINESS_LABEL[device.readiness]}
        </span>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-ink)]">Last check: {device.lastVerifiedIso ?? 'not recorded'}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={actionBtn} data-bot={`av-verify-${device.id}`} onClick={() => void onVerify()}>
          <Check aria-hidden="true" size={14} />
          Verify Today
        </button>
        {device.kind === 'smart_tv' ? (
          <button
            type="button"
            className={device.guestModeReset ? chipOn : chipIdle}
            aria-pressed={device.guestModeReset}
            data-bot={`av-guest-mode-${device.id}`}
            onClick={() => void onGuestMode(!device.guestModeReset)}
          >
            Guest-Mode Signout
          </button>
        ) : null}
        {device.starter ? null : (
          <button type="button" className={actionBtn} data-bot={`av-delete-${device.id}`} onClick={() => void onDelete()}>
            <Trash2 aria-hidden="true" size={14} />
            Delete
          </button>
        )}
      </div>
      {device.kind === 'wifi_mesh' ? <SpeedField id={device.id} mbps={device.lastSpeedMbps} onCommit={onSpeed} /> : null}
      <NoteField id={device.id} notes={device.notes} onCommit={onNote} />
    </article>
  );
}
