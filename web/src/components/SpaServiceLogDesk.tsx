/**
 * Side 1 owner desk for hot tub water chemistry and barrel sauna upkeep.
 *
 * River has a hot tub and a barrel sauna. The Ranch has a pergola hot tub only.
 * A partner session passes `hideLindon` and never sees the Lindon scope note.
 * The log stays empty until someone records a real service check.
 */
import * as React from 'react';
import { ClipboardCopy, Download, RotateCcw, Trash2 } from 'lucide-react';
import {
  KIND_LABEL,
  SAUNA_INSPECTION_POINTS,
  SPA_HONESTY_DISCLAIMER,
  SPA_UNITS,
  addSpaEntry,
  deleteSpaEntry,
  evaluateSpaHealth,
  exportSpaLogCsv,
  exportSpaLogJson,
  formatSpaLogText,
  kindsForUnit,
  loadSpaLog,
  resolveSpaToday,
  saveSpaLog,
  spaRefusalMessage,
  spaScopeNote,
  type SpaEntryInput,
  type SpaHealthStatus,
  type SpaServiceEntry,
  type SpaServiceKind,
  type SpaUnitId,
} from '../lib/spa-service-log';

export type SpaServiceLogDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="spa-service-log-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="spa-service-log-desk"] button,
[data-bot="spa-service-log-desk"] input,
[data-bot="spa-service-log-desk"] select,
[data-bot="spa-service-log-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
[data-bot="spa-service-log-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="spa-service-log-desk"] *,
  [data-bot="spa-service-log-desk"] *::before,
  [data-bot="spa-service-log-desk"] *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipIdle =
  'rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1.5 text-xs text-[var(--uml-muted)]';
const chipOn =
  'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs text-[var(--uml-gold-ink)]';
const field =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-2 text-sm text-[var(--uml-ink)]';
const action =
  'inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs text-[var(--uml-ink)]';

const PILL_CLASS: Record<SpaHealthStatus, string> = {
  unlogged: 'border-[var(--uml-line)] text-[var(--uml-muted)]',
  ready: 'border-[var(--uml-glacier)] text-[var(--uml-glacier)]',
  due_soon: 'border-[var(--uml-gold)] text-[var(--uml-gold)]',
  attention: 'border-[var(--uml-danger)] text-[var(--uml-danger)]',
};

type UnitFilter = SpaUnitId | 'all';
type SanitizerDraft = '' | 'bromine' | 'chlorine';

type Draft = {
  unitId: SpaUnitId;
  kind: SpaServiceKind;
  dateIso: string;
  note: string;
  sanitizer: SanitizerDraft;
  sanitizerPpm: string;
  ph: string;
  alkalinityPpm: string;
  tempF: string;
  cedarBenchesWiped: boolean;
  rocksHeaterClearanceChecked: boolean;
  ventLatchClear: boolean;
};

function blankDraft(dateIso: string): Draft {
  return {
    unitId: 'river_hot_tub',
    kind: 'chemistry_check',
    dateIso,
    note: '',
    sanitizer: '',
    sanitizerPpm: '',
    ph: '',
    alkalinityPpm: '',
    tempF: '',
    cedarBenchesWiped: false,
    rocksHeaterClearanceChecked: false,
    ventLatchClear: false,
  };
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

function entrySummary(entry: SpaServiceEntry): string {
  if (entry.kind === 'chemistry_check') {
    const parts: string[] = [];
    if (entry.sanitizer && entry.sanitizerPpm != null) parts.push(`${entry.sanitizer} ${entry.sanitizerPpm} ppm`);
    else if (entry.sanitizerPpm != null) parts.push(`${entry.sanitizerPpm} ppm`);
    if (entry.ph != null) parts.push(`pH ${entry.ph}`);
    if (entry.alkalinityPpm != null) parts.push(`alkalinity ${entry.alkalinityPpm} ppm`);
    if (entry.tempF != null) parts.push(`${entry.tempF}°F`);
    return parts.join(' · ');
  }
  if (entry.kind !== 'sauna_inspect') return '';
  const flag = (value: boolean | null, label: string) =>
    value == null ? `${label} not recorded` : `${label} ${value ? 'yes' : 'no'}`;
  return [
    flag(entry.cedarBenchesWiped, 'Benches'),
    flag(entry.rocksHeaterClearanceChecked, 'Clearance'),
    flag(entry.ventLatchClear, 'Vent'),
  ].join(' · ');
}

export function SpaServiceLogDesk({ hideLindon = false, todayIso }: SpaServiceLogDeskProps) {
  const today = resolveSpaToday(todayIso);
  const scope = spaScopeNote(hideLindon);
  const [entries, setEntries] = React.useState<SpaServiceEntry[]>([]);
  const [hydrated, setHydrated] = React.useState(false);
  const [filter, setFilter] = React.useState<UnitFilter>('all');
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(today));
  const [notice, setNotice] = React.useState('');
  const logRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    try {
      setEntries(loadSpaLog(window.localStorage));
    } catch {
      setEntries([]);
    }
    setHydrated(true);
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      const saved = saveSpaLog(window.localStorage, entries);
      if (!saved) setNotice('This browser blocked saving the spa log.');
    } catch {
      setNotice('This browser blocked saving the spa log.');
    }
  }, [hydrated, entries]);

  const health = React.useMemo(() => evaluateSpaHealth(entries, today), [entries, today]);
  const logText = React.useMemo(
    () => formatSpaLogText(entries, { hideLindon, todayIso: today }),
    [entries, hideLindon, today],
  );
  const visible = React.useMemo(() => {
    const rows = filter === 'all' ? entries : entries.filter((entry) => entry.unitId === filter);
    return rows.slice().sort((a, b) => b.dateIso.localeCompare(a.dateIso) || a.id.localeCompare(b.id));
  }, [entries, filter]);
  const kindChoices = kindsForUnit(draft.unitId);

  function chooseUnit(unitId: SpaUnitId) {
    const kinds = kindsForUnit(unitId);
    const fallback = kinds[0];
    if (!fallback) return;
    setDraft((current) => ({
      ...current,
      unitId,
      kind: kinds.includes(current.kind) ? current.kind : fallback,
      sanitizer: '',
      sanitizerPpm: '',
      ph: '',
      alkalinityPpm: '',
      tempF: '',
      cedarBenchesWiped: false,
      rocksHeaterClearanceChecked: false,
      ventLatchClear: false,
    }));
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input: SpaEntryInput = {
      unitId: draft.unitId,
      kind: draft.kind,
      dateIso: draft.dateIso,
      note: draft.note,
    };
    if (draft.kind === 'chemistry_check') {
      input.sanitizer = draft.sanitizer || null;
      input.sanitizerPpm = draft.sanitizerPpm;
      input.ph = draft.ph;
      input.alkalinityPpm = draft.alkalinityPpm;
      input.tempF = draft.tempF;
    }
    if (draft.kind === 'sauna_inspect') {
      input.cedarBenchesWiped = draft.cedarBenchesWiped;
      input.rocksHeaterClearanceChecked = draft.rocksHeaterClearanceChecked;
      input.ventLatchClear = draft.ventLatchClear;
    }
    const result = addSpaEntry(entries, input);
    if (!result.ok) {
      setNotice(spaRefusalMessage(result.reason, hideLindon));
      return;
    }
    setEntries(result.entries);
    setDraft((current) => ({
      ...current,
      note: '',
      sanitizer: '',
      sanitizerPpm: '',
      ph: '',
      alkalinityPpm: '',
      tempF: '',
    }));
    setNotice('Logged the service check.');
  }

  async function copyLog() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(logText);
      setNotice('Copied the spa and sauna turnover log.');
    } catch {
      const node = logRef.current;
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The log is selected in the box.');
    }
  }

  function exportCsv() {
    download('uml-spa-service-log.csv', 'text/csv;charset=utf-8', exportSpaLogCsv(entries, { hideLindon, todayIso: today }));
    setNotice('Exported the spa CSV.');
  }

  function exportJson() {
    download(
      'uml-spa-service-log.json',
      'application/json',
      exportSpaLogJson(entries, { hideLindon, todayIso: today }),
    );
    setNotice('Exported the spa JSON.');
  }

  function resetLog() {
    setEntries([]);
    setNotice('Log cleared. It stays empty until the next real check.');
  }

  return (
    <section
      data-bot="spa-service-log-desk"
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-empty={entries.length === 0 ? 'yes' : 'no'}
      className="rounded-3xl p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Hot tub and barrel sauna service log"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner operations</p>
          <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)] sm:text-4xl">Spa and sauna log</h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">
            Turnover water tests, drain-and-refill cycles, filter swaps, cover checks, and barrel sauna upkeep.
            Nothing is recorded until you log a real check.
          </p>
          {scope ? (
            <p data-bot="spa-scope-note" className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">
              {scope}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" data-bot="spa-copy-log" className={action} onClick={() => void copyLog()}>
            <ClipboardCopy size={14} aria-hidden="true" />
            Copy Log
          </button>
          <button type="button" data-bot="spa-export-csv" className={action} onClick={exportCsv}>
            <Download size={14} aria-hidden="true" />
            Export CSV
          </button>
          <button type="button" data-bot="spa-export-json" className={action} onClick={exportJson}>
            <Download size={14} aria-hidden="true" />
            Export JSON
          </button>
          <button type="button" data-bot="spa-reset-log" className={action} onClick={resetLog}>
            <RotateCcw size={14} aria-hidden="true" />
            Reset Log
          </button>
        </div>
      </header>

      <p data-bot="spa-honesty" className="mt-4 max-w-3xl text-xs leading-5 text-[var(--uml-muted)]">
        {SPA_HONESTY_DISCLAIMER}
      </p>

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {SPA_UNITS.map((unit) => {
          const card = health.find((item) => item.unitId === unit.id);
          const status = card?.status ?? 'unlogged';
          return (
            <article
              key={unit.id}
              data-bot="spa-unit-card"
              data-unit={unit.id}
              data-status={status}
              className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4"
            >
              <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{unit.houseLabel}</p>
              <h3 className="mt-1 font-display text-2xl text-[var(--uml-ink)]">{unit.label}</h3>
              <p className="mt-1 text-sm text-[var(--uml-muted)]">{unit.summary}</p>
              <p className="mt-3">
                <span
                  data-bot="spa-health-pill"
                  data-status={status}
                  className={`inline-flex rounded-full border px-2.5 py-1 text-xs ${PILL_CLASS[status]}`}
                >
                  {card?.statusLabel ?? 'Unlogged'}
                </span>
              </p>
              <p className="mt-3 text-sm text-[var(--uml-ink)]">
                Last check{' '}
                <span data-bot="spa-last-check">{card?.lastCheckIso ?? 'Not logged'}</span>
              </p>
              <p className="text-sm text-[var(--uml-ink)]">
                Last drain and refill{' '}
                <span data-bot="spa-last-drain">{card?.lastDrainIso ?? 'Not logged'}</span>
              </p>
              {card && card.reasons.length > 0 ? (
                <p className={`mt-2 text-xs ${status === 'attention' ? 'text-[var(--uml-danger)]' : 'text-[var(--uml-gold)]'}`}>
                  {card.reasons.join(' · ')}
                </p>
              ) : null}
              {unit.chemistry ? (
                <p className="mt-3 text-xs leading-5 text-[var(--uml-muted)]">
                  Reference band: pH {unit.chemistry.phMin}–{unit.chemistry.phMax}, alkalinity{' '}
                  {unit.chemistry.alkalinityMinPpm}–{unit.chemistry.alkalinityMaxPpm} ppm, sanitizer{' '}
                  {unit.chemistry.bromineMinPpm}–{unit.chemistry.bromineMaxPpm} ppm, water at or below{' '}
                  {unit.chemistry.tempMaxF}°F.
                </p>
              ) : null}
              {unit.inspectionPoints.length > 0 ? (
                <ul className="mt-3 list-disc pl-4 text-xs leading-5 text-[var(--uml-muted)]">
                  {unit.inspectionPoints.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              ) : null}
            </article>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Unit filter">
        <button
          type="button"
          data-bot="spa-filter-all"
          className={filter === 'all' ? chipOn : chipIdle}
          aria-pressed={filter === 'all'}
          onClick={() => setFilter('all')}
        >
          All
        </button>
        {SPA_UNITS.map((unit) => (
          <button
            key={unit.id}
            type="button"
            data-bot={`spa-filter-${unit.id}`}
            className={filter === unit.id ? chipOn : chipIdle}
            aria-pressed={filter === unit.id}
            onClick={() => setFilter(unit.id)}
          >
            {unit.label}
          </button>
        ))}
      </div>

      <form data-bot="spa-log-form" className="mt-5 rounded-2xl border border-[var(--uml-line)] p-4" onSubmit={onSubmit} autoComplete="off">
        <h3 className="font-display text-xl text-[var(--uml-ink)]">Log Service Check</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-[var(--uml-muted)]">
            Equipment
            <select
              className={field}
              value={draft.unitId}
              onChange={(event) => {
                const unit = SPA_UNITS.find((item) => item.id === event.target.value);
                if (unit) chooseUnit(unit.id);
              }}
            >
              {SPA_UNITS.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-[var(--uml-muted)]">
            Service
            <select
              className={field}
              value={draft.kind}
              onChange={(event) => {
                const kind = kindChoices.find((item) => item === event.target.value);
                if (!kind) return;
                setDraft((current) => ({ ...current, kind }));
              }}
            >
              {kindChoices.map((kind) => (
                <option key={kind} value={kind}>
                  {KIND_LABEL[kind]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-[var(--uml-muted)]">
            Date
            <input
              className={field}
              type="date"
              value={draft.dateIso}
              onChange={(event) => setDraft((current) => ({ ...current, dateIso: event.target.value }))}
            />
          </label>
          <label className="text-xs text-[var(--uml-muted)] sm:col-span-2">
            Note
            <textarea
              className={field}
              rows={2}
              maxLength={500}
              value={draft.note}
              placeholder="What was checked. Leave out phone numbers, prices, and door codes."
              onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))}
            />
          </label>
        </div>

        {draft.kind === 'chemistry_check' ? (
          <fieldset className="mt-3 grid gap-3 sm:grid-cols-2">
            <legend className="text-xs text-[var(--uml-muted)]">Hot tub chemistry</legend>
            <label className="text-xs text-[var(--uml-muted)]">
              Sanitizer
              <select
                className={field}
                value={draft.sanitizer}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value !== '' && value !== 'bromine' && value !== 'chlorine') return;
                  setDraft((current) => ({ ...current, sanitizer: value }));
                }}
              >
                <option value="">Not recorded</option>
                <option value="bromine">Bromine</option>
                <option value="chlorine">Chlorine</option>
              </select>
            </label>
            <label className="text-xs text-[var(--uml-muted)]">
              Sanitizer ppm
              <input
                className={field}
                inputMode="decimal"
                step="0.1"
                value={draft.sanitizerPpm}
                onChange={(event) => setDraft((current) => ({ ...current, sanitizerPpm: event.target.value }))}
              />
            </label>
            <label className="text-xs text-[var(--uml-muted)]">
              pH
              <input
                className={field}
                inputMode="decimal"
                step="0.1"
                value={draft.ph}
                onChange={(event) => setDraft((current) => ({ ...current, ph: event.target.value }))}
              />
            </label>
            <label className="text-xs text-[var(--uml-muted)]">
              Total alkalinity ppm
              <input
                className={field}
                inputMode="decimal"
                step="1"
                value={draft.alkalinityPpm}
                onChange={(event) => setDraft((current) => ({ ...current, alkalinityPpm: event.target.value }))}
              />
            </label>
            <label className="text-xs text-[var(--uml-muted)]">
              Water temperature °F
              <input
                className={field}
                inputMode="decimal"
                step="0.1"
                value={draft.tempF}
                onChange={(event) => setDraft((current) => ({ ...current, tempF: event.target.value }))}
              />
            </label>
            <p className="text-xs leading-5 text-[var(--uml-muted)] sm:col-span-2">
              Reference band: pH 7.2–7.8, alkalinity 80–120 ppm, sanitizer 3–5 ppm, water at or below 104°F. Leave a
              field blank when it was not measured.
            </p>
          </fieldset>
        ) : null}

        {draft.kind === 'sauna_inspect' ? (
          <fieldset className="mt-3 space-y-2">
            <legend className="text-xs text-[var(--uml-muted)]">Barrel sauna checklist</legend>
            <label className="flex items-center gap-2 text-sm text-[var(--uml-ink)]">
              <input
                type="checkbox"
                checked={draft.cedarBenchesWiped}
                onChange={(event) => setDraft((current) => ({ ...current, cedarBenchesWiped: event.target.checked }))}
              />
              {SAUNA_INSPECTION_POINTS[0]}
            </label>
            <label className="flex items-center gap-2 text-sm text-[var(--uml-ink)]">
              <input
                type="checkbox"
                checked={draft.rocksHeaterClearanceChecked}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, rocksHeaterClearanceChecked: event.target.checked }))
                }
              />
              {SAUNA_INSPECTION_POINTS[1]}
            </label>
            <label className="flex items-center gap-2 text-sm text-[var(--uml-ink)]">
              <input
                type="checkbox"
                checked={draft.ventLatchClear}
                onChange={(event) => setDraft((current) => ({ ...current, ventLatchClear: event.target.checked }))}
              />
              {SAUNA_INSPECTION_POINTS[2]}
            </label>
          </fieldset>
        ) : null}

        <button
          type="submit"
          data-bot="spa-save-entry"
          className="mt-4 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm text-[var(--uml-gold-ink)]"
        >
          Save check
        </button>
      </form>

      <div className="mt-5">
        <h3 className="font-display text-xl text-[var(--uml-ink)]">Service entries</h3>
        {visible.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--uml-muted)]">No service entries yet.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {visible.map((entry) => {
              const unit = SPA_UNITS.find((item) => item.id === entry.unitId);
              const summary = entrySummary(entry);
              return (
                <li
                  key={entry.id}
                  data-bot="spa-entry"
                  data-id={entry.id}
                  data-unit={entry.unitId}
                  data-kind={entry.kind}
                  className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm text-[var(--uml-ink)]">
                        {entry.dateIso} · {unit?.label ?? entry.unitId} · {KIND_LABEL[entry.kind]}
                      </p>
                      {summary ? <p className="mt-1 text-sm text-[var(--uml-muted)]">{summary}</p> : null}
                      {entry.note ? <p className="mt-1 text-sm text-[var(--uml-ink)]">{entry.note}</p> : null}
                    </div>
                    <button
                      type="button"
                      data-bot="spa-delete-entry"
                      className={action}
                      onClick={() => {
                        setEntries((current) => deleteSpaEntry(current, entry.id));
                        setNotice('Removed that service entry.');
                      }}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {notice ? (
        <p role="status" className="mt-4 text-sm text-[var(--uml-ink)]">
          {notice}
        </p>
      ) : null}

      <label className="mt-5 block text-xs text-[var(--uml-muted)]">
        Turnover log
        <textarea
          ref={logRef}
          data-bot="spa-log-text"
          readOnly
          value={logText}
          rows={8}
          className={`${field} font-mono`}
        />
      </label>
    </section>
  );
}
