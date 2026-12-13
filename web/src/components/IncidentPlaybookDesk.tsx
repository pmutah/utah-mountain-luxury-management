import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Copy, Download, RotateCcw, Trash2 } from 'lucide-react';
import {
  HOUSE_LABEL,
  INCIDENT_SCENARIOS,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  SCENARIO_LABEL,
  SEVERITY_LABEL,
  STATUS_LABEL,
  addIncident,
  addIncidentNote,
  amenityFocus,
  checklistProgress,
  exportIncidentCsv,
  exportIncidentJson,
  filterIncidents,
  guestAlertDraft,
  incidentCounts,
  incidentDeskLead,
  loadIncidentLog,
  ownerDispatchBrief,
  playbookSteps,
  refusalMessage,
  removeIncident,
  resetChecks,
  saveIncidentLog,
  toggleCheck,
  updateIncidentStatus,
  visibleIncidentHouses,
  type IncidentHouseId,
  type IncidentLogState,
  type IncidentScenarioId,
  type IncidentSeverity,
  type IncidentStatus,
} from '../lib/incident-playbook';

/**
 * Owner desk for severe weather, utility faults, and guest notes.
 * Alpine Pine and Fresh Snow both come from `--uml-*` tokens.
 * The log starts empty. Lindon stays off a partner desk.
 */

const DESK_CSS = `
[data-bot="incident-playbook-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="incident-playbook-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="incident-playbook-desk"],
  [data-bot="incident-playbook-desk"] *,
  [data-bot="incident-playbook-desk"] *::before,
  [data-bot="incident-playbook-desk"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipIdle =
  'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';
const chipOn =
  'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';
const field =
  'w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)] outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';

const SEVERITY_COLOR: Record<IncidentSeverity, string> = {
  advisory: 'var(--uml-glacier)',
  urgent: 'var(--uml-gold)',
  critical: 'var(--uml-danger)',
};

export type IncidentPlaybookDeskProps = {
  hideLindon?: boolean;
};

function readInitial(hideLindon: boolean): IncidentLogState {
  if (typeof window === 'undefined') return { version: 1, entries: [], checks: [] };
  return loadIncidentLog(window.localStorage, { hideLindon });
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

function clock(iso: string): string {
  return iso.slice(0, 16).replace('T', ' ');
}

function selectBox(node: HTMLTextAreaElement | null) {
  if (!node) return;
  node.focus();
  node.select();
}

export function IncidentPlaybookDesk({ hideLindon = false }: IncidentPlaybookDeskProps) {
  const [log, setLog] = useState<IncidentLogState>(() => readInitial(hideLindon));
  const [houseFilter, setHouseFilter] = useState<IncidentHouseId | 'all'>('all');
  const [formHouse, setFormHouse] = useState<IncidentHouseId>('river');
  const [scenario, setScenario] = useState<IncidentScenarioId>('winter_storm');
  const [severity, setSeverity] = useState<IncidentSeverity>('advisory');
  const [statusPick, setStatusPick] = useState<IncidentStatus>('monitoring');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState('');
  const loadedFor = useRef(hideLindon);
  const guestRef = useRef<HTMLTextAreaElement | null>(null);
  const ownerRef = useRef<HTMLTextAreaElement | null>(null);

  const houses = visibleIncidentHouses(hideLindon);
  const shownHouse: IncidentHouseId | 'all' = hideLindon && houseFilter === 'lindon' ? 'all' : houseFilter;
  const draftHouse: IncidentHouseId = shownHouse === 'all' ? (houses.includes(formHouse) ? formHouse : 'river') : shownHouse;
  const checklistHouses = shownHouse === 'all' ? houses : [shownHouse];
  const entries = filterIncidents(log, { hideLindon, house: shownHouse });
  const counts = incidentCounts(log, { hideLindon, house: shownHouse });
  const guest = guestAlertDraft({ house: shownHouse, scenario, severity, hideLindon });
  const brief = ownerDispatchBrief({ house: shownHouse, scenario, severity, hideLindon });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (loadedFor.current !== hideLindon) {
      loadedFor.current = hideLindon;
      setLog(loadIncidentLog(window.localStorage, { hideLindon }));
      return;
    }
    saveIncidentLog(window.localStorage, log, { hideLindon });
  }, [log, hideLindon]);

  useEffect(() => {
    if (!hideLindon) return;
    setHouseFilter((current) => (current === 'lindon' ? 'all' : current));
    setFormHouse((current) => (current === 'lindon' ? 'river' : current));
  }, [hideLindon]);

  function onAdd(event: FormEvent) {
    event.preventDefault();
    const result = addIncident(
      log,
      {
        house: draftHouse,
        scenario,
        severity,
        status: statusPick,
        title,
        note: note.trim() ? note : undefined,
        at: new Date().toISOString(),
      },
      { hideLindon },
    );
    if (!result.ok) {
      setNotice(refusalMessage(result.reason));
      return;
    }
    setLog(result.state);
    setTitle('');
    setNote('');
    setNotice('Incident logged. Nothing was invented before this.');
  }

  function onStatus(id: string, status: IncidentStatus) {
    const result = updateIncidentStatus(log, id, status, { hideLindon, at: new Date().toISOString() });
    if (!result.ok) {
      setNotice(refusalMessage(result.reason));
      return;
    }
    setLog(result.state);
    setNotice(`Marked ${STATUS_LABEL[status].toLowerCase()}.`);
  }

  function onNote(id: string, text: string) {
    const result = addIncidentNote(log, id, text, { hideLindon, at: new Date().toISOString() });
    if (!result.ok) {
      setNotice(refusalMessage(result.reason));
      return;
    }
    setLog(result.state);
    setNotice('Note added.');
  }

  function onRemove(id: string) {
    const result = removeIncident(log, id, { hideLindon });
    if (!result.ok) {
      setNotice(refusalMessage(result.reason));
      return;
    }
    setLog(result.state);
    setNotice('Incident removed.');
  }

  async function copyFrom(text: string, node: HTMLTextAreaElement | null, okNotice: string) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setNotice(okNotice);
    } catch {
      selectBox(node);
      setNotice('Clipboard was blocked. The text is selected in the box.');
    }
  }

  return (
    <section
      data-bot="incident-playbook-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      className="rounded-3xl p-4 text-[var(--uml-ink)] sm:p-6"
      aria-labelledby="incident-playbook-title"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner operations</p>
          <h2 id="incident-playbook-title" className="mt-1 font-display text-3xl text-[var(--uml-ink)]">
            Emergency and severe-weather desk
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{incidentDeskLead(hideLindon)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="incident-export-csv"
            className={chipIdle}
            onClick={() => download('incident-log.csv', 'text/csv', exportIncidentCsv(log, { hideLindon, house: shownHouse }))}
          >
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            CSV
          </button>
          <button
            type="button"
            data-bot="incident-export-json"
            className={chipIdle}
            onClick={() =>
              download('incident-log.json', 'application/json', exportIncidentJson(log, { hideLindon, house: shownHouse }))
            }
          >
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            JSON
          </button>
        </div>
      </header>

      <p className="mt-4 text-sm text-[var(--uml-muted)]" data-bot="incident-counts" data-total={counts.total} data-active={counts.active}>
        {counts.total === 0
          ? 'No incidents are logged.'
          : `${counts.active} active, ${counts.monitoring} monitoring, ${counts.resolved} resolved.`}
      </p>
      <p className="mt-2 text-sm text-[var(--uml-muted)]" aria-live="polite" data-bot="incident-notice">
        {notice}
      </p>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
        <button
          type="button"
          data-bot="incident-house-all"
          aria-pressed={shownHouse === 'all'}
          className={shownHouse === 'all' ? chipOn : chipIdle}
          onClick={() => setHouseFilter('all')}
        >
          All houses
        </button>
        {houses.map((house) => (
          <button
            key={house}
            type="button"
            data-bot={`incident-house-${house}`}
            aria-pressed={shownHouse === house}
            className={shownHouse === house ? chipOn : chipIdle}
            onClick={() => {
              setHouseFilter(house);
              setFormHouse(house);
            }}
          >
            {HOUSE_LABEL[house]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Incident scenario">
        {INCIDENT_SCENARIOS.map((item) => (
          <button
            key={item}
            type="button"
            data-bot={`incident-scenario-${item}`}
            aria-pressed={scenario === item}
            className={scenario === item ? chipOn : chipIdle}
            onClick={() => setScenario(item)}
          >
            {SCENARIO_LABEL[item]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Severity">
        {INCIDENT_SEVERITIES.map((level) => (
          <button
            key={level}
            type="button"
            data-bot={`incident-severity-${level}`}
            aria-pressed={severity === level}
            className={severity === level ? chipOn : chipIdle}
            onClick={() => setSeverity(level)}
          >
            <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full" style={{ background: SEVERITY_COLOR[level] }} />
            {SEVERITY_LABEL[level]}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-2xl">Owner checklist</h3>
            <button
              type="button"
              data-bot="incident-reset-checks"
              className={chipIdle}
              onClick={() => {
                setLog(resetChecks(log, { house: shownHouse, scenario }, { hideLindon }));
                setNotice('Checklist reset.');
              }}
            >
              <RotateCcw className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              Reset checklist
            </button>
          </div>
          <div className="mt-3 space-y-4">
            {checklistHouses.map((house) => {
              const steps = playbookSteps(house, scenario, severity, { hideLindon });
              const progress = checklistProgress(log, house, scenario, severity, { hideLindon });
              const focus = scenario === 'utility_amenity' ? amenityFocus(house, { hideLindon }) : '';
              return (
                <article key={house} data-bot={`incident-checklist-${house}`} className="rounded-2xl border border-[var(--uml-line)] p-4">
                  <h4 className="font-display text-xl">{HOUSE_LABEL[house]}</h4>
                  <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                    {progress.done} of {progress.total} marked
                  </p>
                  {focus ? (
                    <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="incident-amenity-focus">
                      {focus}
                    </p>
                  ) : null}
                  <ul className="mt-3 space-y-3">
                    {steps.map((step) => {
                      const done = log.checks.some((mark) => mark.stepId === step.id);
                      return (
                        <li key={step.id} data-bot="incident-step" data-step={step.id} data-house={step.house} data-severity={step.severity}>
                          <label className="flex items-start gap-3 text-sm">
                            <input
                              type="checkbox"
                              className="mt-1 h-4 w-4 accent-[var(--uml-gold)]"
                              data-bot={`incident-check-${step.id}`}
                              checked={done}
                              onChange={() => setLog(toggleCheck(log, step.id, { hideLindon }))}
                            />
                            <span>
                              <span className="block text-[var(--uml-ink)]">{step.title}</span>
                              <span className="mt-1 block text-xs uppercase tracking-[0.14em]" style={{ color: SEVERITY_COLOR[step.severity] }}>
                                {SEVERITY_LABEL[step.severity]}
                              </span>
                              <span className="mt-1 block leading-5 text-[var(--uml-muted)]">{step.detail}</span>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </article>
              );
            })}
          </div>
        </div>

        <div>
          <h3 className="font-display text-2xl">Incident log</h3>
          <form data-bot="incident-add-form" className="mt-3 rounded-2xl border border-[var(--uml-line)] p-4" onSubmit={onAdd} autoComplete="off">
            <p className="text-sm text-[var(--uml-muted)]">
              Log a real event for {HOUSE_LABEL[draftHouse]}. The desk does not open one for you.
            </p>
            {shownHouse === 'all' ? (
              <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="incident-form-house">
                House
                <select
                  id="incident-form-house"
                  data-bot="incident-form-house"
                  className={`${field} mt-2`}
                  value={draftHouse}
                  onChange={(event) => setFormHouse(event.target.value as IncidentHouseId)}
                >
                  {houses.map((house) => (
                    <option key={house} value={house}>
                      {HOUSE_LABEL[house]}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="incident-title">
              Title
              <input
                id="incident-title"
                data-bot="incident-title"
                className={`${field} mt-2`}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={`${SCENARIO_LABEL[scenario]} at ${HOUSE_LABEL[draftHouse]}`}
              />
            </label>
            <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="incident-opening-note">
              Opening note
              <textarea
                id="incident-opening-note"
                data-bot="incident-opening-note"
                className={`${field} mt-2 min-h-20`}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="What you saw, and when. Leave access details off this page."
              />
            </label>
            <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="incident-status-pick">
              Status
              <select
                id="incident-status-pick"
                data-bot="incident-status-pick"
                className={`${field} mt-2`}
                value={statusPick}
                onChange={(event) => setStatusPick(event.target.value as IncidentStatus)}
              >
                {INCIDENT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABEL[status]}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" data-bot="incident-add" className={`${chipOn} mt-4`}>
              Add incident
            </button>
          </form>

          <div className="mt-4 space-y-3" data-bot="incident-log" data-count={entries.length}>
            {entries.length === 0 ? (
              <p className="text-sm text-[var(--uml-muted)]" data-bot="incident-log-empty">
                No incidents are logged. This desk starts quiet until you add one.
              </p>
            ) : (
              entries.map((entry) => (
                <article
                  key={entry.id}
                  data-bot="incident-entry"
                  data-house={entry.house}
                  data-scenario={entry.scenario}
                  data-status={entry.status}
                  data-severity={entry.severity}
                  className="rounded-2xl border border-[var(--uml-line)] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-2xl">{entry.title}</p>
                      <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                        {HOUSE_LABEL[entry.house]} · {SCENARIO_LABEL[entry.scenario]} · {SEVERITY_LABEL[entry.severity]}
                      </p>
                      <p className="mt-1 text-xs text-[var(--uml-muted)]">
                        Opened {clock(entry.openedAt)} · Updated {clock(entry.updatedAt)}
                      </p>
                    </div>
                    <button type="button" data-bot={`incident-remove-${entry.id}`} className={chipIdle} onClick={() => onRemove(entry.id)}>
                      <Trash2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={`Status for ${entry.title}`}>
                    {INCIDENT_STATUSES.map((status) => (
                      <button
                        key={status}
                        type="button"
                        data-bot={`incident-status-${entry.id}-${status}`}
                        aria-pressed={entry.status === status}
                        className={entry.status === status ? chipOn : chipIdle}
                        onClick={() => onStatus(entry.id, status)}
                      >
                        {STATUS_LABEL[status]}
                      </button>
                    ))}
                  </div>
                  {entry.notes.length > 0 ? (
                    <ul className="mt-3 space-y-2">
                      {entry.notes.map((item) => (
                        <li key={item.id} data-bot="incident-note" className="text-sm text-[var(--uml-muted)]">
                          <span className="mr-2 text-xs uppercase tracking-[0.14em]">{clock(item.at)}</span>
                          {item.text}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <form
                    className="mt-3 flex flex-wrap gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const data = new FormData(event.currentTarget);
                      const text = String(data.get('note') ?? '');
                      onNote(entry.id, text);
                      event.currentTarget.reset();
                    }}
                  >
                    <label className="sr-only" htmlFor={`incident-note-${entry.id}`}>
                      Note for {entry.title}
                    </label>
                    <input
                      id={`incident-note-${entry.id}`}
                      name="note"
                      data-bot={`incident-note-input-${entry.id}`}
                      className={`${field} min-w-0 flex-1`}
                      placeholder="Add a timestamped note"
                    />
                    <button type="submit" data-bot={`incident-note-add-${entry.id}`} className={chipIdle}>
                      Add note
                    </button>
                  </form>
                </article>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-[var(--uml-line)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-2xl">Guest alert draft</h3>
            <button
              type="button"
              data-bot="incident-copy-guest"
              className={chipIdle}
              onClick={() => {
                if (!guest.ok) {
                  setNotice('That draft is not on this desk.');
                  return;
                }
                void copyFrom(guest.text, guestRef.current, 'Guest note copied.');
              }}
            >
              <Copy className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              Copy
            </button>
          </div>
          <textarea
            ref={guestRef}
            data-bot="incident-guest-draft"
            className={`${field} mt-3 min-h-64`}
            readOnly
            value={guest.ok ? guest.text : ''}
            aria-label="Guest alert draft"
          />
        </article>
        <article className="rounded-2xl border border-[var(--uml-line)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-2xl">Owner dispatch brief</h3>
            <button
              type="button"
              data-bot="incident-copy-owner"
              className={chipIdle}
              onClick={() => {
                if (!brief.ok) {
                  setNotice('That brief is not on this desk.');
                  return;
                }
                void copyFrom(brief.text, ownerRef.current, 'Dispatch brief copied.');
              }}
            >
              <Copy className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              Copy
            </button>
          </div>
          <textarea
            ref={ownerRef}
            data-bot="incident-owner-brief"
            className={`${field} mt-3 min-h-64`}
            readOnly
            value={brief.ok ? brief.text : ''}
            aria-label="Owner dispatch brief"
          />
        </article>
      </div>
    </section>
  );
}
