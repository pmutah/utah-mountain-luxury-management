/**
 * Side 1 owner desk for quiet hours, parking, and good-neighbor stewardship.
 *
 * Alpine Pine and Fresh Snow both read `--uml-*` tokens. The log starts empty.
 * A partner session passes `hideLindon` and never sees the Lindon House.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Copy, Download, Trash2 } from 'lucide-react';
import { currentDayIso } from '../lib/months';
import {
  HOUSE_LABEL,
  STATUS_LABEL,
  STEWARD_STATUSES,
  STEWARD_TIERS,
  STEWARD_TRIGGERS,
  TIER_LABEL,
  TRIGGER_LABEL,
  addStewardEntry,
  composeEscalation,
  containsStewardLeak,
  emptyStewardLog,
  exportStewardCsv,
  exportStewardJson,
  filterStewardEntries,
  houseStewardBoundary,
  isStewardDate,
  loadStewardLog,
  overnightCap,
  publishedQuietClock,
  removeStewardEntry,
  saveStewardLog,
  setStewardStatus,
  stewardCounts,
  stewardDeskLead,
  stewardRefusalMessage,
  stewardshipBrief,
  triggersForHouse,
  visibleStewardHouses,
  type StewardEntry,
  type StewardHouseId,
  type StewardLog,
  type StewardStatus,
  type StewardTierId,
  type StewardTriggerId,
} from '../lib/quiet-steward';

export type QuietStewardDeskProps = {
  hideLindon?: boolean;
  todayIso?: string;
};

type HouseFilter = StewardHouseId | 'all';
type TriggerFilter = StewardTriggerId | 'all';
type StatusFilter = StewardStatus | 'all';
type TierFilter = StewardTierId | 'all';
type CopyKind = 'draft' | 'brief';

const DESK_CSS = `
[data-bot="quiet-steward-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-bg);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="quiet-steward-desk"] button,
[data-bot="quiet-steward-desk"] input,
[data-bot="quiet-steward-desk"] select,
[data-bot="quiet-steward-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
[data-bot="quiet-steward-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="quiet-steward-desk"] *,
  [data-bot="quiet-steward-desk"] *::before,
  [data-bot="quiet-steward-desk"] *::after {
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

function readInitial(hideLindon: boolean): StewardLog {
  if (typeof window === 'undefined') return emptyStewardLog();
  return loadStewardLog(window.localStorage, { hideLindon });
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

function Stat({ id, label, value }: { id: string; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-3 py-3" data-bot={`quiet-stat-${id}`}>
      <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--uml-muted)]">{label}</p>
      <p className="mt-1 font-display text-2xl text-[var(--uml-ink)]">{value}</p>
    </div>
  );
}

export function QuietStewardDesk({ hideLindon = false, todayIso }: QuietStewardDeskProps) {
  const today = todayIso && isStewardDate(todayIso) ? todayIso : currentDayIso();
  const houses = visibleStewardHouses(hideLindon);
  const [log, setLog] = useState<StewardLog>(() => readInitial(hideLindon));
  const [house, setHouse] = useState<StewardHouseId>('river');
  const [trigger, setTrigger] = useState<StewardTriggerId>('outdoor_noise');
  const [tier, setTier] = useState<StewardTierId>('tier_1_courtesy');
  const [status, setStatus] = useState<StewardStatus>('open');
  const [date, setDate] = useState(today);
  const [notes, setNotes] = useState('');
  const [entryId, setEntryId] = useState('');
  const [listHouse, setListHouse] = useState<HouseFilter>('all');
  const [listTrigger, setListTrigger] = useState<TriggerFilter>('all');
  const [listTier, setListTier] = useState<TierFilter>('all');
  const [listStatus, setListStatus] = useState<StatusFilter>('all');
  const [notice, setNotice] = useState('');
  const hideRef = useRef(hideLindon);
  const draftRef = useRef<HTMLTextAreaElement>(null);
  const briefRef = useRef<HTMLTextAreaElement>(null);
  const pendingSelect = useRef<CopyKind | null>(null);

  const deskHouse = houses.includes(house) ? house : (houses[0] ?? 'river');
  const triggerChoices = triggersForHouse(deskHouse, { hideLindon });
  const deskTrigger = triggerChoices.includes(trigger) ? trigger : (triggerChoices[0] ?? 'outdoor_noise');
  const activeListHouse: HouseFilter = hideLindon && listHouse === 'lindon' ? 'all' : listHouse;
  const query = useMemo(
    () => ({
      hideLindon,
      todayIso: today,
      house: activeListHouse,
      trigger: listTrigger,
      tier: listTier,
      status: listStatus,
    }),
    [hideLindon, today, activeListHouse, listTrigger, listTier, listStatus],
  );
  const entries = useMemo(() => filterStewardEntries(log, query), [log, query]);
  const counts = useMemo(() => stewardCounts(log, query), [log, query]);
  const playbook = useMemo(
    () => composeEscalation({ house: deskHouse, trigger: deskTrigger, hideLindon }),
    [deskHouse, deskTrigger, hideLindon],
  );
  const selected = playbook.ok ? playbook.steps.find((step) => step.tier === tier) ?? playbook.steps[0] : null;
  const draftText = selected?.text ?? '';
  const brief = useMemo(() => stewardshipBrief(log, query), [log, query]);
  const briefText = brief.ok ? brief.text : '';
  const cap = overnightCap(deskHouse, { hideLindon });
  const clock = publishedQuietClock(deskHouse, { hideLindon });
  const boundary = houseStewardBoundary(deskHouse, { hideLindon });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (hideRef.current !== hideLindon) {
      hideRef.current = hideLindon;
      setListHouse('all');
      setListTrigger('all');
      setListTier('all');
      setListStatus('all');
      setHouse('river');
      setTrigger('outdoor_noise');
      setTier('tier_1_courtesy');
      setStatus('open');
      setDate(today);
      setNotes('');
      setEntryId('');
      setLog(readInitial(hideLindon));
      return;
    }
    saveStewardLog(window.localStorage, log, { hideLindon });
  }, [log, hideLindon, today]);

  useEffect(() => {
    const which = pendingSelect.current;
    if (!which) return;
    pendingSelect.current = null;
    const node = which === 'draft' ? draftRef.current : briefRef.current;
    node?.focus();
    node?.select();
  }, [draftText, briefText, notice]);

  function chooseHouse(next: StewardHouseId) {
    setHouse(next);
    const allowed = triggersForHouse(next, { hideLindon });
    if (!allowed.includes(trigger)) setTrigger(allowed[0] ?? 'outdoor_noise');
  }

  function edit(entry: StewardEntry) {
    setEntryId(entry.id);
    setHouse(entry.house);
    setTrigger(entry.trigger);
    setTier(entry.tier);
    setStatus(entry.status);
    setDate(entry.dateIso);
    setNotes(entry.notes);
    setNotice('');
  }

  function clearForm() {
    setEntryId('');
    setStatus('open');
    setDate(today);
    setNotes('');
    setNotice('');
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addStewardEntry(
      log,
      {
        id: entryId || undefined,
        house: deskHouse,
        trigger: deskTrigger,
        tier,
        status,
        dateIso: date,
        notes,
      },
      { hideLindon, todayIso: today },
    );
    if (!result.ok) {
      setNotice(stewardRefusalMessage(result.reason));
      return;
    }
    setLog(result.log);
    setEntryId(result.entry.id);
    setNotes(result.entry.notes);
    const leaked = containsStewardLeak(notes);
    setNotice(leaked ? 'Saved. Private details were removed.' : entryId ? 'Entry updated.' : 'Entry added.');
  }

  function resolve(entry: StewardEntry, next: StewardStatus) {
    const result = setStewardStatus(log, entry.id, next, { hideLindon });
    if (!result.ok) {
      setNotice(stewardRefusalMessage(result.reason));
      return;
    }
    setLog(result.log);
    if (entryId === entry.id) setStatus(next);
    setNotice(next === 'resolved' ? 'Marked resolved.' : 'Reopened.');
  }

  function remove(id: string) {
    const result = removeStewardEntry(log, id, { hideLindon });
    if (!result.ok) {
      setNotice(stewardRefusalMessage(result.reason));
      return;
    }
    setLog(result.log);
    if (entryId === id) clearForm();
    setNotice('Entry removed.');
  }

  async function copyText(kind: CopyKind) {
    const text = kind === 'draft' ? draftText : briefText;
    if (!text) {
      setNotice(kind === 'draft' ? 'The host message is not ready.' : 'The summary is not ready.');
      return;
    }
    const node = kind === 'draft' ? draftRef.current : briefRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setNotice(kind === 'draft' ? 'Copied the host message draft.' : 'Copied the stewardship summary.');
    } catch {
      pendingSelect.current = kind;
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The text is selected in the box.');
    }
  }

  function exportCsv() {
    download(`uml-quiet-steward-${today}.csv`, 'text/csv;charset=utf-8', exportStewardCsv(log, query));
    setNotice('Exported the stewardship CSV for this view.');
  }

  function exportJson() {
    download(`uml-quiet-steward-${today}.json`, 'application/json', exportStewardJson(log, query));
    setNotice('Exported the stewardship JSON for this view.');
  }

  return (
    <section
      data-bot="quiet-steward-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-empty={entries.length === 0 ? 'yes' : 'no'}
      data-house={deskHouse}
      data-spa={deskHouse === 'lindon' ? 'no' : 'yes'}
      className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Owner quiet hours, parking, and good-neighbor stewardship"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner operations</p>
          <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)]">Quiet hours, parking, and good neighbors</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{stewardDeskLead(hideLindon)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" data-bot="quiet-export-csv" className={chipIdle} onClick={exportCsv}>
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            CSV
          </button>
          <button type="button" data-bot="quiet-export-json" className={chipIdle} onClick={exportJson}>
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            JSON
          </button>
        </div>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat id="open" label="Open" value={String(counts.open)} />
        <Stat id="resolved" label="Resolved" value={String(counts.resolved)} />
        <Stat id="clock" label="Quiet hours" value={clock || '—'} />
        <Stat id="cap" label="Overnight cap" value={cap == null ? '—' : String(cap)} />
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Draft house">
        {houses.map((item) => (
          <button
            key={item}
            type="button"
            data-bot={`quiet-house-${item}`}
            aria-pressed={deskHouse === item}
            className={deskHouse === item ? chipOn : chipIdle}
            onClick={() => chooseHouse(item)}
          >
            {HOUSE_LABEL[item]}
          </button>
        ))}
      </div>

      <blockquote
        data-bot="quiet-boundary"
        className="mt-4 border-l-2 border-[var(--uml-gold)] pl-4 text-sm leading-6 text-[var(--uml-muted)]"
      >
        {boundary}
      </blockquote>

      {deskHouse === 'lindon' ? (
        <p data-bot="quiet-spa-unavailable" className="mt-3 flex items-start gap-2 text-sm text-[var(--uml-gold)]" role="status">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Spa after hours stays off this house. There is no hot tub and no sauna.</span>
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Stewardship topic">
        {triggerChoices.map((item) => (
          <button
            key={item}
            type="button"
            data-bot={`quiet-trigger-${item}`}
            aria-pressed={deskTrigger === item}
            className={deskTrigger === item ? chipOn : chipIdle}
            onClick={() => setTrigger(item)}
          >
            {TRIGGER_LABEL[item]}
          </button>
        ))}
      </div>

      {playbook.ok ? (
        <ol className="mt-5 grid gap-3 lg:grid-cols-3" data-bot="quiet-ladder">
          {playbook.steps.map((step, index) => (
            <li key={step.tier}>
              <button
                type="button"
                data-bot={`quiet-tier-${step.tier}`}
                aria-pressed={tier === step.tier}
                className={`h-full w-full rounded-2xl border px-4 py-4 text-left ${
                  tier === step.tier ? 'border-[var(--uml-gold)] bg-[var(--uml-bg)]' : 'border-[var(--uml-line)]'
                }`}
                onClick={() => setTier(step.tier)}
              >
                <span className="font-display text-3xl text-[var(--uml-gold)]">{index + 1}</span>
                <span className="mt-2 block text-[11px] uppercase tracking-[0.18em] text-[var(--uml-muted)]">
                  {TIER_LABEL[step.tier]}
                </span>
                <span className="mt-1 block font-display text-xl text-[var(--uml-ink)]">{step.subject}</span>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-4 text-sm text-[var(--uml-gold)]" role="status">
          {stewardRefusalMessage(playbook.reason)}
        </p>
      )}

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div>
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-2xl text-[var(--uml-ink)]">Host message draft</h3>
            <button type="button" data-bot="quiet-copy-draft" className={chipIdle} onClick={() => void copyText('draft')}>
              <Copy className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              Copy
            </button>
          </div>
          <textarea
            ref={draftRef}
            data-bot="quiet-host-draft"
            readOnly
            value={draftText}
            rows={12}
            aria-label="Host message draft"
            className={`${field} font-serif leading-6`}
          />
        </div>
        <div>
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-2xl text-[var(--uml-ink)]">Stewardship summary</h3>
            <button type="button" data-bot="quiet-copy-brief" className={chipIdle} onClick={() => void copyText('brief')}>
              <Copy className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              Copy
            </button>
          </div>
          <textarea
            ref={briefRef}
            data-bot="quiet-steward-brief"
            readOnly
            value={briefText}
            rows={12}
            aria-label="Stewardship summary brief"
            className={`${field} font-serif leading-6`}
          />
        </div>
      </div>

      <form className="mt-6 rounded-2xl border border-[var(--uml-line)] p-4" onSubmit={onSubmit} data-bot="quiet-log-form">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h3 className="font-display text-2xl text-[var(--uml-ink)]">Stewardship log</h3>
          <button type="button" data-bot="quiet-new" className={chipIdle} onClick={clearForm}>
            New entry
          </button>
        </div>
        <p className="mt-1 text-sm text-[var(--uml-muted)]">Record only what you observed. The log starts empty.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Date
            <input
              id="quiet-date"
              data-bot="quiet-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={field}
            />
          </label>
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Status</p>
            <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label="Entry status">
              {STEWARD_STATUSES.map((item) => (
                <button
                  key={item}
                  type="button"
                  data-bot={`quiet-form-status-${item}`}
                  aria-pressed={status === item}
                  className={status === item ? chipOn : chipIdle}
                  onClick={() => setStatus(item)}
                >
                  {STATUS_LABEL[item]}
                </button>
              ))}
            </div>
          </div>
        </div>
        <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Notes
          <textarea
            id="quiet-notes"
            data-bot="quiet-notes"
            value={notes}
            rows={3}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="What you observed. Private details are removed before anything is saved."
            className={field}
          />
        </label>
        <button
          type="submit"
          data-bot="quiet-steward-save"
          className="mt-3 rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-4 py-2 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]"
        >
          {entryId ? 'Update entry' : 'Add to the log'}
        </button>
      </form>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Log house">
        <button
          type="button"
          data-bot="quiet-log-house-all"
          aria-pressed={activeListHouse === 'all'}
          className={activeListHouse === 'all' ? chipOn : chipIdle}
          onClick={() => setListHouse('all')}
        >
          All
        </button>
        {houses.map((item) => (
          <button
            key={item}
            type="button"
            data-bot={`quiet-log-house-${item}`}
            aria-pressed={activeListHouse === item}
            className={activeListHouse === item ? chipOn : chipIdle}
            onClick={() => setListHouse(item)}
          >
            {HOUSE_LABEL[item]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Log topic">
        <button
          type="button"
          data-bot="quiet-log-trigger-all"
          aria-pressed={listTrigger === 'all'}
          className={listTrigger === 'all' ? chipOn : chipIdle}
          onClick={() => setListTrigger('all')}
        >
          All topics
        </button>
        {STEWARD_TRIGGERS.map((item) => (
          <button
            key={item}
            type="button"
            data-bot={`quiet-log-trigger-${item}`}
            aria-pressed={listTrigger === item}
            className={listTrigger === item ? chipOn : chipIdle}
            onClick={() => setListTrigger(item)}
          >
            {TRIGGER_LABEL[item]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Log tier">
        <button
          type="button"
          data-bot="quiet-log-tier-all"
          aria-pressed={listTier === 'all'}
          className={listTier === 'all' ? chipOn : chipIdle}
          onClick={() => setListTier('all')}
        >
          All steps
        </button>
        {STEWARD_TIERS.map((item) => (
          <button
            key={item}
            type="button"
            data-bot={`quiet-log-tier-${item}`}
            aria-pressed={listTier === item}
            className={listTier === item ? chipOn : chipIdle}
            onClick={() => setListTier(item)}
          >
            {TIER_LABEL[item]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Log status">
        <button
          type="button"
          data-bot="quiet-log-status-all"
          aria-pressed={listStatus === 'all'}
          className={listStatus === 'all' ? chipOn : chipIdle}
          onClick={() => setListStatus('all')}
        >
          All
        </button>
        {STEWARD_STATUSES.map((item) => (
          <button
            key={item}
            type="button"
            data-bot={`quiet-log-status-${item}`}
            aria-pressed={listStatus === item}
            className={listStatus === item ? chipOn : chipIdle}
            onClick={() => setListStatus(item)}
          >
            {STATUS_LABEL[item]}
          </button>
        ))}
      </div>

      {entries.length === 0 ? (
        <p data-bot="quiet-log-empty" className="mt-4 text-sm leading-6 text-[var(--uml-muted)]">
          The stewardship log is empty. Nothing here is a sample complaint.
        </p>
      ) : (
        <ul className="mt-4 space-y-3" data-bot="quiet-log">
          {entries.map((entry) => (
            <li
              key={entry.id}
              data-bot={`quiet-entry-${entry.id}`}
              className="rounded-2xl border border-[var(--uml-line)] px-4 py-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">
                    {entry.dateIso} · {HOUSE_LABEL[entry.house]}
                  </p>
                  <p className="mt-1 font-display text-xl text-[var(--uml-ink)]">
                    {TRIGGER_LABEL[entry.trigger]} · {TIER_LABEL[entry.tier]}
                  </p>
                  <p className="mt-1 text-sm text-[var(--uml-muted)]">{STATUS_LABEL[entry.status]}</p>
                  {entry.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-ink)]">{entry.notes}</p> : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" data-bot={`quiet-edit-${entry.id}`} className={chipIdle} onClick={() => edit(entry)}>
                    Edit
                  </button>
                  {entry.status === 'open' ? (
                    <button
                      type="button"
                      data-bot={`quiet-resolve-${entry.id}`}
                      className={chipIdle}
                      onClick={() => resolve(entry, 'resolved')}
                    >
                      Resolve
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-bot={`quiet-reopen-${entry.id}`}
                      className={chipIdle}
                      onClick={() => resolve(entry, 'open')}
                    >
                      Reopen
                    </button>
                  )}
                  <button type="button" data-bot={`quiet-remove-${entry.id}`} className={chipIdle} onClick={() => remove(entry.id)}>
                    <Trash2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {notice ? (
        <p data-bot="quiet-notice" className="mt-4 text-sm text-[var(--uml-gold)]" role="status">
          {notice}
        </p>
      ) : null}
    </section>
  );
}
