/**
 * Side 1 owner desk for exterior lighting, motion floods, pathway bulbs, and dark-sky checks.
 *
 * Fixtures stay unverified until an owner records a lighting walk. A partner
 * session passes `hideLindon` and never sees that house. Persists through
 * saveLightingDesk at uml-exterior-lighting-v1.
 */
import * as React from 'react';
import { Copy, Download, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  CATEGORY_LABEL,
  DARK_SKY_NOTICE,
  HOUSE_CHIP,
  HOUSE_LABEL,
  LIGHTING_CATEGORIES,
  LIGHTING_DUE_SOON_DAYS,
  LIGHTING_LABEL_LIMIT,
  LIGHTING_NOTE_LIMIT,
  LIGHTING_STORAGE_KEY,
  LIGHTING_WALK_RESULTS,
  LIGHTING_WALKER_LIMIT,
  RESULT_LABEL,
  addLightingFixture,
  deleteLightingFixture,
  deleteLightingLog,
  exportLightingCsv,
  exportLightingJson,
  exteriorLightingDeskLead,
  formatLightingBrief,
  lightingCategoriesForHouse,
  lightingRefusalMessage,
  listLightingAlerts,
  listLightingFixtures,
  listLightingLogs,
  loadLightingDesk,
  recordLightingWalk,
  resetVisibleLighting,
  resolveLightingToday,
  saveLightingDesk,
  starterLightingState,
  summarizeLighting,
  visibleLightingHouses,
  type LightingCategory,
  type LightingFixtureDraft,
  type LightingHouseId,
  type LightingState,
  type LightingWalkDraft,
  type LightingWalkResult,
  type ListedLightingFixture,
  type ListedLightingLog,
} from '../lib/exterior-lighting-desk';

export type ExteriorLightingDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="exterior-lighting-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="exterior-lighting-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="exterior-lighting-desk"] button,
[data-bot="exterior-lighting-desk"] input,
[data-bot="exterior-lighting-desk"] select,
[data-bot="exterior-lighting-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="exterior-lighting-desk"] *,
  [data-bot="exterior-lighting-desk"] *::before,
  [data-bot="exterior-lighting-desk"] *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipIdle =
  'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn =
  'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const field =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]';

type HouseFilter = LightingHouseId | 'all';
type CategoryFilter = LightingCategory | 'all';

function readInitial(hideLindon: boolean): LightingState {
  if (typeof window === 'undefined') return starterLightingState({ hideLindon });
  try {
    return loadLightingDesk(window.localStorage, { hideLindon });
  } catch {
    return starterLightingState({ hideLindon });
  }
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

function statusTone(status: ListedLightingFixture['status']): string {
  if (status === 'overdue' || status === 'bulb_out' || status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'working') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(row: ListedLightingFixture): string {
  if (row.status === 'bulb_out') return row.lastCheckedIso ? `Bulb out since ${row.lastCheckedIso}` : 'Bulb out';
  if (row.status === 'unverified' || row.nextDueIso == null) return 'No lighting walk recorded';
  if (row.status === 'overdue') return `Overdue since ${row.nextDueIso}`;
  if (row.daysRemaining === 0) return `Due ${row.nextDueIso}`;
  return `Next due ${row.nextDueIso}`;
}

function FixtureCard({
  row,
  today,
  onWalk,
  onDelete,
}: {
  row: ListedLightingFixture;
  today: string;
  onWalk: (draft: LightingWalkDraft) => void;
  onDelete: (id: string) => void;
}) {
  const [result, setResult] = React.useState<LightingWalkResult>('working');
  const [date, setDate] = React.useState(today);
  const [walker, setWalker] = React.useState('');
  const [notes, setNotes] = React.useState('');

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onWalk({
      fixtureId: row.id,
      result,
      checkedIso: date,
      walker,
      notes,
    });
  }

  return (
    <article
      className={`rounded-2xl border bg-[var(--uml-bg)] p-4 ${row.status === 'working' ? 'border-[var(--uml-line)]' : 'border-[var(--uml-gold)]'}`}
      data-bot={`exterior-lighting-fixture-${row.id}`}
      data-house={row.house}
      data-category={row.category}
      data-status={row.status}
      data-custom={row.custom ? 'yes' : 'no'}
      data-next-due={row.nextDueIso ?? ''}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{HOUSE_LABEL[row.house]}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.categoryLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.area}</p>
        <p className="text-[10px] uppercase tracking-[0.16em]" style={{ color: statusTone(row.status) }}>
          {row.statusLabel}
        </p>
      </div>
      <h3 className="font-display mt-2 text-2xl leading-tight">{row.label}</h3>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        Every {row.cadenceDays} days · {timingLine(row)}
      </p>
      {row.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{row.notes}</p> : null}
      <form className="mt-4" data-bot={`exterior-lighting-walk-${row.id}`} onSubmit={onSubmit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Walk date
            <input
              type="date"
              className={field}
              data-bot={`exterior-lighting-date-${row.id}`}
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Result
            <select
              className={field}
              data-bot={`exterior-lighting-result-${row.id}`}
              value={result}
              onChange={(event) => setResult(event.target.value as LightingWalkResult)}
            >
              {LIGHTING_WALK_RESULTS.map((id) => (
                <option key={id} value={id}>
                  {RESULT_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Walker
            <input
              className={field}
              maxLength={LIGHTING_WALKER_LIMIT}
              data-bot={`exterior-lighting-walker-${row.id}`}
              value={walker}
              autoComplete="off"
              onChange={(event) => setWalker(event.target.value)}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
            Notes
            <textarea
              className={field}
              rows={2}
              maxLength={LIGHTING_NOTE_LIMIT}
              data-bot={`exterior-lighting-notes-${row.id}`}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>
        </div>
        <button type="submit" className={`${chipOn} mt-3`} data-bot={`exterior-lighting-save-${row.id}`}>
          Save lighting walk
        </button>
      </form>
      {row.custom ? (
        <button
          type="button"
          className={`${chipIdle} mt-3 inline-flex items-center gap-2`}
          data-bot={`exterior-lighting-delete-fixture-${row.id}`}
          onClick={() => onDelete(row.id)}
        >
          <Trash2 size={14} aria-hidden />
          Delete fixture
        </button>
      ) : null}
    </article>
  );
}

function LogRow({ entry, onDelete }: { entry: ListedLightingLog; onDelete: (id: string) => void }) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`exterior-lighting-log-${entry.id}`}
      data-house={entry.house}
      data-result={entry.result}
    >
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {entry.houseLabel} · {entry.resultLabel} · {entry.categoryLabel} · {entry.checkedIso}
      </p>
      {entry.walker ? <p className="mt-2 text-sm text-[var(--uml-muted)]">Walker: {entry.walker}</p> : null}
      {entry.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{entry.notes}</p> : null}
      <button
        type="button"
        data-bot={`exterior-lighting-delete-log-${entry.id}`}
        className={`${chipIdle} mt-3 inline-flex items-center gap-2`}
        onClick={() => onDelete(entry.id)}
      >
        <Trash2 size={14} aria-hidden />
        Delete log
      </button>
    </article>
  );
}

export function ExteriorLightingDesk({ hideLindon = false, todayIso }: ExteriorLightingDeskProps) {
  const today = React.useMemo(() => resolveLightingToday(todayIso), [todayIso]);
  const [state, setState] = React.useState<LightingState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const [addHouse, setAddHouse] = React.useState<LightingHouseId>('river');
  const [addCategory, setAddCategory] = React.useState<LightingCategory>('entry_keypad_illumination');
  const [addArea, setAddArea] = React.useState('');
  const [addLabel, setAddLabel] = React.useState('');
  const [addCadence, setAddCadence] = React.useState('');
  const [addNotes, setAddNotes] = React.useState('');
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleLightingHouses(hideLindon);
  const addCategories = lightingCategoriesForHouse(addHouse);
  const screenQuery = React.useMemo(
    () => ({
      hideLindon,
      todayIso: today,
      house: activeHouse,
      category,
    }),
    [hideLindon, today, activeHouse, category],
  );
  const auditQuery = React.useMemo(() => ({ hideLindon, todayIso: today }), [hideLindon, today]);
  const summary = React.useMemo(() => summarizeLighting(state, auditQuery), [state, auditQuery]);
  const alerts = React.useMemo(() => listLightingAlerts(state, auditQuery), [state, auditQuery]);
  const fixtures = React.useMemo(() => listLightingFixtures(state, screenQuery), [state, screenQuery]);
  const logs = React.useMemo(() => listLightingLogs(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatLightingBrief(state, auditQuery), [state, auditQuery]);

  React.useEffect(() => {
    setCopied(false);
  }, [brief]);

  React.useEffect(() => {
    if (!copied || typeof window === 'undefined') return;
    const id = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  React.useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    skipSave.current = true;
    setState(readInitial(hideLindon));
    setHouse('all');
    setCategory('all');
    setAddHouse('river');
    setAddCategory('entry_keypad_illumination');
    setNotice('');
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveLightingDesk(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onWalk(draft: LightingWalkDraft) {
    const result = recordLightingWalk(state, draft, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(lightingRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Lighting walk recorded.');
  }

  function onDeleteFixture(id: string) {
    const result = deleteLightingFixture(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(lightingRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Custom fixture removed.');
  }

  function onDeleteLog(id: string) {
    const result = deleteLightingLog(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(lightingRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Service log removed.');
  }

  function onReset() {
    setState(resetVisibleLighting(state, { hideLindon, todayIso: today }));
    setNotice('Visible fixtures reset.');
  }

  function onAddHouse(next: LightingHouseId) {
    setAddHouse(next);
    const allowed = lightingCategoriesForHouse(next);
    if (!allowed.includes(addCategory)) setAddCategory(allowed[0] ?? 'entry_keypad_illumination');
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft: LightingFixtureDraft = {
      house: addHouse,
      category: addCategory,
      area: addArea,
      label: addLabel,
      notes: addNotes,
      cadenceDays: addCadence.trim() === '' ? null : addCadence,
    };
    const result = addLightingFixture(state, draft, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(lightingRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setAddArea('');
    setAddLabel('');
    setAddCadence('');
    setAddNotes('');
    setNotice('Custom fixture added.');
  }

  function exportCsv() {
    download(`uml-exterior-lighting-${today}.csv`, 'text/csv;charset=utf-8', exportLightingCsv(state, auditQuery));
  }

  function exportJson() {
    download(
      `uml-exterior-lighting-${today}.json`,
      'application/json;charset=utf-8',
      exportLightingJson(state, auditQuery),
    );
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Night-arrival brief copied.');
    } catch {
      const node = briefRef.current;
      node?.focus();
      node?.select();
      let fallback = false;
      try {
        fallback = document.execCommand('copy');
      } catch {
        fallback = false;
      }
      setCopied(fallback);
      setNotice(fallback ? 'Night-arrival brief copied.' : 'Clipboard was blocked. The brief is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="exterior-lighting-desk"
      data-storage-key={LIGHTING_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-season={summary.season}
      aria-label="Exterior lighting desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Exterior lighting and night arrival</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{exteriorLightingDeskLead(hideLindon)}</p>
      </header>
      <p
        className="mt-4 rounded-2xl border border-[var(--uml-gold)] bg-[var(--uml-bg)] px-4 py-3 text-sm leading-6"
        data-bot="exterior-lighting-dark-sky"
        data-season={summary.season}
      >
        {DARK_SKY_NOTICE} Daylight cue: {summary.seasonLabel}.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3" data-bot="exterior-lighting-kpis" aria-label="Lighting summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="exterior-lighting-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Fixtures</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="exterior-lighting-kpi-working" data-count={summary.working}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Working</p>
          <p className="uml-num mt-1 text-3xl">{summary.working}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="exterior-lighting-kpi-due-soon" data-count={summary.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due soon</p>
          <p className="uml-num mt-1 text-3xl">{summary.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="exterior-lighting-kpi-overdue" data-count={summary.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{summary.overdue}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="exterior-lighting-kpi-unverified" data-count={summary.unverified}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unverified</p>
          <p className="uml-num mt-1 text-3xl">{summary.unverified}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="exterior-lighting-kpi-bulb-out" data-count={summary.bulbOut}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Bulb out</p>
          <p className="uml-num mt-1 text-3xl">{summary.bulbOut}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        Due soon means {LIGHTING_DUE_SOON_DAYS} days or fewer remain. Overdue means the last working walk is older than the cadence. Unverified means no lighting walk has been recorded. A bulb-out stays out of the cadence until a working or replaced walk.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="exterior-lighting-house-filters">
        <button
          type="button"
          data-bot="exterior-lighting-house-all"
          aria-pressed={activeHouse === 'all'}
          className={activeHouse === 'all' ? chipOn : chipIdle}
          onClick={() => setHouse('all')}
        >
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`exterior-lighting-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="exterior-lighting-category-filters">
        <button
          type="button"
          data-bot="exterior-lighting-category-all"
          aria-pressed={category === 'all'}
          className={category === 'all' ? chipOn : chipIdle}
          onClick={() => setCategory('all')}
        >
          All categories
        </button>
        {LIGHTING_CATEGORIES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`exterior-lighting-category-${id}`}
            aria-pressed={category === id}
            className={category === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="exterior-lighting-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy brief'}
        </button>
        <button type="button" data-bot="exterior-lighting-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="exterior-lighting-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="exterior-lighting-reset-visible" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="exterior-lighting-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="exterior-lighting-brief"
        aria-label="Exterior lighting and night-arrival brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="exterior-lighting-alerts">
        <h3 className="font-display text-2xl">Open night-arrival alerts</h3>
        {alerts.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No overdue, due-soon, or bulb-out fixtures.</p> : null}
        {alerts.map((alert) => (
          <p key={alert.id} className="text-sm text-[var(--uml-muted)]" data-bot={`exterior-lighting-alert-${alert.id}`} data-status={alert.status}>
            {alert.houseLabel} · {alert.categoryLabel} · {alert.statusLabel}
            {alert.nextDueIso ? ` · due ${alert.nextDueIso}` : ''}
          </p>
        ))}
      </section>

      <section className="mt-8 space-y-3" data-bot="exterior-lighting-fixtures">
        <h3 className="font-display text-2xl">Fixtures</h3>
        {fixtures.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No fixtures for this filter.</p> : null}
        {fixtures.map((row) => (
          <FixtureCard key={row.id} row={row} today={today} onWalk={onWalk} onDelete={onDeleteFixture} />
        ))}
      </section>

      <section className="mt-8" data-bot="exterior-lighting-add">
        <h3 className="font-display text-2xl">Add a fixture</h3>
        <form className="mt-4" data-bot="exterior-lighting-add-form" onSubmit={onAdd}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              House
              <select
                className={field}
                data-bot="exterior-lighting-add-house"
                value={addHouse}
                onChange={(event) => onAddHouse(event.target.value as LightingHouseId)}
              >
                {houses.map((id) => (
                  <option key={id} value={id}>
                    {HOUSE_CHIP[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Category
              <select
                className={field}
                data-bot="exterior-lighting-add-category"
                value={addCategory}
                onChange={(event) => setAddCategory(event.target.value as LightingCategory)}
              >
                {addCategories.map((id) => (
                  <option key={id} value={id}>
                    {CATEGORY_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Area
              <input
                className={field}
                maxLength={120}
                data-bot="exterior-lighting-add-area"
                value={addArea}
                autoComplete="off"
                onChange={(event) => setAddArea(event.target.value)}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Label
              <input
                className={field}
                maxLength={LIGHTING_LABEL_LIMIT}
                data-bot="exterior-lighting-add-label"
                value={addLabel}
                autoComplete="off"
                onChange={(event) => setAddLabel(event.target.value)}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Cadence days
              <input
                className={field}
                inputMode="numeric"
                data-bot="exterior-lighting-add-cadence"
                value={addCadence}
                autoComplete="off"
                onChange={(event) => setAddCadence(event.target.value)}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Notes
              <textarea
                className={field}
                rows={2}
                maxLength={LIGHTING_NOTE_LIMIT}
                data-bot="exterior-lighting-add-notes"
                value={addNotes}
                onChange={(event) => setAddNotes(event.target.value)}
              />
            </label>
          </div>
          <button type="submit" className={`${chipOn} mt-3 inline-flex items-center gap-2`} data-bot="exterior-lighting-add-save">
            <Plus size={14} aria-hidden />
            Add fixture
          </button>
        </form>
      </section>

      <section className="mt-8" data-bot="exterior-lighting-logs">
        <h3 className="font-display text-2xl">Bulb and fixture service log</h3>
        <div className="mt-3 space-y-3">
          {logs.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">Bulb and fixture service log is empty.</p> : null}
          {logs.map((entry) => (
            <LogRow key={entry.id} entry={entry} onDelete={onDeleteLog} />
          ))}
        </div>
      </section>
    </section>
  );
}
