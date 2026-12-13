/**
 * Side 1 owner desk for smoke/CO tests, extinguisher gauges, GFCI buttons,
 * egress latches, and first-aid restocks.
 *
 * Alpine Pine and Fresh Snow both read `--uml-*` tokens.
 * Starter checkpoints begin with blank test dates and blank expiration dates.
 * A partner session passes `hideLindon` and never sees that house.
 * Saving in that mode leaves those rows already in Storage on disk.
 */
import * as React from 'react';
import { ClipboardCopy, Download } from 'lucide-react';
import {
  DUE_SOON_DAYS,
  EXPIRY_SOON_DAYS,
  HOUSE_PILL,
  KIND_LABEL,
  LABEL_LIMIT,
  NOTE_LIMIT,
  SAFETY_CADENCE_DAYS,
  SAFETY_HONESTY_NOTICE,
  SAFETY_KINDS,
  ZONE_LIMIT,
  addSafetyCheckpoint,
  exportSafetyAuditCsv,
  exportSafetyAuditJson,
  formatSafetyAuditText,
  listSafetyDevices,
  loadSafetyAudit,
  recordSafetyTest,
  removeSafetyCheckpoint,
  resetVisibleSafety,
  resolveSafetyToday,
  safetyDeskLead,
  safetyKpis,
  safetyRefusalMessage,
  saveSafetyAudit,
  setSafetyExpiration,
  setSafetyNote,
  starterSafetyDevices,
  visibleSafetyHouses,
  type SafetyDevice,
  type SafetyHouseId,
  type SafetyKind,
  type SafetyRow,
  type SafetyStatus,
} from '../lib/safety-audit';

export type SafetyAuditDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="safety-audit-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="safety-audit-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="safety-audit-desk"] button,
[data-bot="safety-audit-desk"] input,
[data-bot="safety-audit-desk"] select {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="safety-audit-desk"] *,
  [data-bot="safety-audit-desk"] *::before,
  [data-bot="safety-audit-desk"] *::after {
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
const actionBtn =
  'inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-ink)]';

type HouseFilter = SafetyHouseId | 'all';
type KindFilter = SafetyKind | 'all';

function initialDevices(hideLindon: boolean): SafetyDevice[] {
  if (typeof window === 'undefined') return starterSafetyDevices({ hideLindon });
  return loadSafetyAudit(window.localStorage, { hideLindon });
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

function statusClass(status: SafetyStatus): string {
  if (status === 'overdue' || status === 'expired_hardware') return 'border-[var(--uml-danger)] text-[var(--uml-danger)]';
  if (status === 'due_soon') return 'border-[var(--uml-gold)] text-[var(--uml-gold)]';
  if (status === 'verified') return 'border-[var(--uml-success)] text-[var(--uml-success)]';
  return 'border-[var(--uml-line)] text-[var(--uml-muted)]';
}

function countClass(tone: 'ink' | 'ok' | 'soon' | 'late' | 'open'): string {
  if (tone === 'late') return 'text-[var(--uml-danger)]';
  if (tone === 'soon') return 'text-[var(--uml-gold)]';
  if (tone === 'ok') return 'text-[var(--uml-success)]';
  if (tone === 'open') return 'text-[var(--uml-muted)]';
  return 'text-[var(--uml-ink)]';
}

function timingLine(row: SafetyRow): string {
  if (row.status === 'expired_hardware' && row.unitExpiresIso) return `Unit date ${row.unitExpiresIso} has passed`;
  if (row.status === 'untested' || row.lastTestedIso == null) return 'No test recorded';
  if (row.daysSinceTest != null && row.daysSinceTest > row.cadenceDays) {
    const late = row.daysSinceTest - row.cadenceDays;
    return late === 1 ? '1 day past the cadence' : `${late} days past the cadence`;
  }
  if (row.lastTestedIso) return `Last tested ${row.lastTestedIso}`;
  return 'No test recorded';
}

function NoteField({ row, onCommit }: { row: SafetyRow; onCommit: (value: string) => void }) {
  const [value, setValue] = React.useState(row.notes);
  React.useEffect(() => {
    setValue(row.notes);
  }, [row.id, row.notes]);
  return (
    <label className="block text-xs text-[var(--uml-muted)]" htmlFor={`safety-note-${row.id}`}>
      Note
      <input
        id={`safety-note-${row.id}`}
        data-bot={`safety-note-${row.id}`}
        value={value}
        maxLength={NOTE_LIMIT}
        autoComplete="off"
        className={field}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => {
          if (value === row.notes) return;
          onCommit(value);
        }}
      />
    </label>
  );
}

export function SafetyAuditDesk({ hideLindon = false, todayIso }: SafetyAuditDeskProps) {
  const today = resolveSafetyToday(todayIso);
  const houses = visibleSafetyHouses(hideLindon);
  const [devices, setDevices] = React.useState<SafetyDevice[]>(() => initialDevices(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [kind, setKind] = React.useState<KindFilter>('all');
  const [banner, setBanner] = React.useState('');
  const [draftHouse, setDraftHouse] = React.useState<SafetyHouseId>(houses[0] ?? 'river');
  const [draftKind, setDraftKind] = React.useState<SafetyKind>('smoke_co');
  const [zone, setZone] = React.useState('');
  const [label, setLabel] = React.useState('');

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    setDevices(loadSafetyAudit(window.localStorage, { hideLindon }));
  }, [hideLindon]);

  React.useEffect(() => {
    const allowed = visibleSafetyHouses(hideLindon);
    if (!allowed.includes(draftHouse)) setDraftHouse(allowed[0] ?? 'river');
    if (house !== 'all' && !allowed.includes(house)) setHouse('all');
  }, [hideLindon, draftHouse, house]);

  const rows = React.useMemo(
    () => listSafetyDevices(devices, { hideLindon, todayIso: today, house, kind }),
    [devices, hideLindon, today, house, kind],
  );
  const kpis = React.useMemo(() => safetyKpis(devices, { hideLindon, todayIso: today }), [devices, hideLindon, today]);

  function commit(next: SafetyDevice[], message: string) {
    setDevices(next);
    setBanner(message);
    if (typeof window === 'undefined') return;
    saveSafetyAudit(window.localStorage, next, { hideLindon });
  }

  function onTest(id: string) {
    const result = recordSafetyTest(devices, id, today, { hideLindon });
    if (!result.ok) {
      setBanner(safetyRefusalMessage(result.reason));
      return;
    }
    commit(result.devices, 'Test recorded for today.');
  }

  function onExpires(id: string, value: string) {
    const result = setSafetyExpiration(devices, id, value, { hideLindon });
    if (!result.ok) {
      setBanner(safetyRefusalMessage(result.reason));
      return;
    }
    commit(result.devices, value.trim() ? 'Expiration saved.' : 'Expiration cleared.');
  }

  function onNote(id: string, value: string) {
    const result = setSafetyNote(devices, id, value, { hideLindon });
    if (!result.ok) {
      setBanner(safetyRefusalMessage(result.reason));
      return;
    }
    commit(result.devices, 'Note saved.');
  }

  function onRemove(id: string) {
    const result = removeSafetyCheckpoint(devices, id, { hideLindon });
    if (!result.ok) {
      setBanner(safetyRefusalMessage(result.reason));
      return;
    }
    commit(result.devices, 'Checkpoint removed.');
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addSafetyCheckpoint(
      devices,
      { house: draftHouse, kind: draftKind, zone, label },
      { hideLindon },
    );
    if (!result.ok) {
      setBanner(safetyRefusalMessage(result.reason));
      return;
    }
    setZone('');
    setLabel('');
    commit(result.devices, 'Checkpoint added. It starts untested.');
  }

  function onReset() {
    if (typeof window === 'undefined') {
      setDevices(starterSafetyDevices({ hideLindon }));
      setBanner('Visible checkpoints reset.');
      return;
    }
    const next = resetVisibleSafety(window.localStorage, { hideLindon, todayIso: today });
    setDevices(next);
    setBanner('Visible checkpoints reset.');
  }

  async function onCopy() {
    const text = formatSafetyAuditText(devices, { hideLindon, todayIso: today });
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard) {
        setBanner('Copy is unavailable in this browser.');
        return;
      }
      await navigator.clipboard.writeText(text);
      setBanner('Audit sheet copied.');
    } catch {
      setBanner('Copy failed in this browser.');
    }
  }

  function onCsv() {
    download(
      'safety-audit.csv',
      'text/csv;charset=utf-8',
      exportSafetyAuditCsv(devices, { hideLindon, todayIso: today }),
    );
    setBanner('CSV exported.');
  }

  function onJson() {
    download(
      'safety-audit.json',
      'application/json',
      exportSafetyAuditJson(devices, { hideLindon, todayIso: today }),
    );
    setBanner('JSON exported.');
  }

  const counts: Array<{ label: string; value: number; tone: 'ink' | 'ok' | 'soon' | 'late' | 'open' }> = [
    { label: 'Total Checkpoints', value: kpis.total, tone: 'ink' },
    { label: 'Verified', value: kpis.verified, tone: 'ok' },
    { label: 'Due Soon', value: kpis.dueSoon, tone: 'soon' },
    { label: 'Overdue/Expired', value: kpis.overdueOrExpired, tone: 'late' },
    { label: 'Untested', value: kpis.untested, tone: 'open' },
  ];

  return (
    <section
      data-bot="safety-audit-desk"
      data-partner={hideLindon ? 'true' : 'false'}
      data-today={today}
      data-kpi-total={kpis.total}
      data-kpi-verified={kpis.verified}
      data-kpi-due-soon={kpis.dueSoon}
      data-kpi-overdue={kpis.overdueOrExpired}
      data-kpi-untested={kpis.untested}
      className="rounded-3xl p-5 sm:p-7"
      aria-label="Safety device inspection desk"
    >
      <style>{DESK_CSS}</style>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs uppercase tracking-[0.18em] text-[var(--uml-gold)]">Life safety</p>
          <h2 className="mt-1 text-2xl font-semibold text-[var(--uml-ink)]">Safety inspection</h2>
          <p className="mt-2 text-sm text-[var(--uml-muted)]">{safetyDeskLead(hideLindon)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" data-bot="safety-copy-sheet" className={actionBtn} onClick={() => void onCopy()}>
            <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy Audit Sheet
          </button>
          <button type="button" data-bot="safety-export-csv" className={actionBtn} onClick={onCsv}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button type="button" data-bot="safety-export-json" className={actionBtn} onClick={onJson}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export JSON
          </button>
          <button type="button" data-bot="safety-reset-visible" className={actionBtn} onClick={onReset}>
            Reset Visible
          </button>
        </div>
      </div>

      <p data-bot="safety-honesty" className="mt-4 text-sm leading-6 text-[var(--uml-muted)]">
        {SAFETY_HONESTY_NOTICE}
      </p>
      <p className="mt-2 text-xs leading-5 text-[var(--uml-muted)]">
        Smoke, CO, extinguisher gauges, GFCI buttons, and first-aid kits are checked every {SAFETY_CADENCE_DAYS.smoke_co}{' '}
        days. Egress latches are checked every {SAFETY_CADENCE_DAYS.egress} days. Due soon means {DUE_SOON_DAYS} days
        before the cadence, or a unit date inside {EXPIRY_SOON_DAYS} days.
      </p>

      <dl data-bot="safety-kpis" className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {counts.map((item) => (
          <div key={item.label} className="rounded-2xl border border-[var(--uml-line)] px-3 py-3">
            <dt className="text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">{item.label}</dt>
            <dd className={`mt-1 text-2xl font-semibold tabular-nums ${countClass(item.tone)}`}>{item.value}</dd>
          </div>
        ))}
      </dl>

      {banner ? (
        <p role="status" className="mt-4 text-sm text-[var(--uml-ink)]">
          {banner}
        </p>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House filter">
        <button type="button" className={house === 'all' ? chipOn : chipIdle} aria-pressed={house === 'all'} onClick={() => setHouse('all')}>
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`safety-house-${id}`}
            className={house === id ? chipOn : chipIdle}
            aria-pressed={house === id}
            onClick={() => setHouse(id)}
          >
            {HOUSE_PILL[id]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Kind filter">
        <button type="button" className={kind === 'all' ? chipOn : chipIdle} aria-pressed={kind === 'all'} onClick={() => setKind('all')}>
          All kinds
        </button>
        {SAFETY_KINDS.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`safety-kind-${id}`}
            className={kind === id ? chipOn : chipIdle}
            aria-pressed={kind === id}
            onClick={() => setKind(id)}
          >
            {KIND_LABEL[id]}
          </button>
        ))}
      </div>

      <form data-bot="safety-add-form" className="mt-5 rounded-2xl border border-[var(--uml-line)] p-4" onSubmit={onAdd}>
        <h3 className="text-sm font-semibold text-[var(--uml-ink)]">Add Safety Checkpoint</h3>
        <p className="mt-1 text-xs text-[var(--uml-muted)]">New checkpoints start untested. Record a date only after a real button test or inventory.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-[var(--uml-muted)]">
            House
            <select className={field} value={draftHouse} onChange={(event) => setDraftHouse(event.target.value as SafetyHouseId)}>
              {houses.map((id) => (
                <option key={id} value={id}>
                  {HOUSE_PILL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-[var(--uml-muted)]">
            Kind
            <select className={field} value={draftKind} onChange={(event) => setDraftKind(event.target.value as SafetyKind)}>
              {SAFETY_KINDS.map((id) => (
                <option key={id} value={id}>
                  {KIND_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-[var(--uml-muted)]">
            Zone
            <input
              className={field}
              value={zone}
              maxLength={ZONE_LIMIT}
              autoComplete="off"
              required
              onChange={(event) => setZone(event.target.value)}
            />
          </label>
          <label className="text-xs text-[var(--uml-muted)]">
            Label
            <input
              className={field}
              value={label}
              maxLength={LABEL_LIMIT}
              autoComplete="off"
              placeholder={KIND_LABEL[draftKind]}
              onChange={(event) => setLabel(event.target.value)}
            />
          </label>
        </div>
        <button type="submit" data-bot="safety-add-checkpoint" className={`${actionBtn} mt-3`}>
          Add Safety Checkpoint
        </button>
      </form>

      <div className="mt-5 space-y-3" data-bot="safety-rows" data-count={rows.length}>
        {rows.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No checkpoints in this filter.</p> : null}
        {rows.map((row) => (
          <article
            key={row.id}
            data-bot={`safety-row-${row.id}`}
            data-house={row.house}
            data-kind={row.kind}
            data-status={row.status}
            data-starter={row.starter ? 'true' : 'false'}
            className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
                  {row.houseLabel} · {row.kindLabel} · {row.cadenceDays}-day cadence
                </p>
                <h3 className="mt-1 text-base font-semibold text-[var(--uml-ink)]">{row.zone}</h3>
                <p className="text-sm text-[var(--uml-muted)]">{row.label}</p>
                <p className="mt-1 text-xs text-[var(--uml-muted)]">{timingLine(row)}</p>
              </div>
              <span className={`rounded-full border px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] ${statusClass(row.status)}`}>
                {row.statusLabel}
              </span>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-[auto_minmax(0,12rem)_minmax(0,1fr)] sm:items-end">
              <button type="button" data-bot={`safety-test-${row.id}`} className={actionBtn} onClick={() => onTest(row.id)}>
                Record Test Today
              </button>
              <label className="text-xs text-[var(--uml-muted)]">
                Unit expiration
                <input
                  type="date"
                  data-bot={`safety-expires-${row.id}`}
                  className={field}
                  value={row.unitExpiresIso ?? ''}
                  onChange={(event) => onExpires(row.id, event.target.value)}
                />
              </label>
              <NoteField row={row} onCommit={(value) => onNote(row.id, value)} />
            </div>
            {row.starter ? null : (
              <button type="button" data-bot={`safety-remove-${row.id}`} className={`${actionBtn} mt-3`} onClick={() => onRemove(row.id)}>
                Remove
              </button>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
