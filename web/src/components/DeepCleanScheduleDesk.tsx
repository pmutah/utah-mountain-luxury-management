/**
 * Side 1 owner desk for periodic deep-clean, glass, carpet, cedar, and spa purge.
 *
 * Alpine Pine and Fresh Snow both come from `--uml-*` tokens.
 * The schedule starts empty. A starter pack adds the published scopes for that house.
 * A partner session passes `hideLindon` and never sees Lindon tasks.
 * Notes drop door codes, network passwords, phone numbers, and booking language.
 * Persists through saveDeepCleanSchedule at uml-deep-clean-v1.
 */
import * as React from 'react';
import { Copy, Download } from 'lucide-react';
import {
  CATEGORY_LABEL,
  DEEP_CLEAN_CATEGORIES,
  DEEP_CLEAN_DUE_SOON_DAYS,
  DEEP_CLEAN_STORAGE_KEY,
  HOUSE_LABEL,
  applyDeepCleanPack,
  buildDeepCleanCrewBrief,
  deepCleanDeskLead,
  deepCleanRefusalMessage,
  deepCleanStarterTasks,
  emptyDeepCleanSchedule,
  exportDeepCleanCsv,
  exportDeepCleanJson,
  listDeepCleanTasks,
  loadDeepCleanSchedule,
  markDeepCleanedToday,
  removeDeepCleanTask,
  resolveDeepCleanToday,
  saveDeepCleanSchedule,
  saveDeepCleanTask,
  summarizeDeepClean,
  visibleDeepCleanHouses,
  type DeepCleanCategory,
  type DeepCleanHouseId,
  type DeepCleanHouseReadiness,
  type DeepCleanState,
  type DeepCleanStatus,
  type DeepCleanTaskDraft,
  type ListedDeepCleanTask,
} from '../lib/deep-clean-schedule';

export type DeepCleanScheduleDeskProps = {
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="deep-clean-schedule-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="deep-clean-schedule-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="deep-clean-schedule-desk"] button,
[data-bot="deep-clean-schedule-desk"] input,
[data-bot="deep-clean-schedule-desk"] select,
[data-bot="deep-clean-schedule-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
[data-bot="deep-clean-schedule-desk"] .deep-clean-gold {
  background: var(--uml-gold);
}
[data-bot="deep-clean-schedule-desk"] .deep-clean-glacier {
  background: var(--uml-glacier);
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="deep-clean-schedule-desk"] *,
  [data-bot="deep-clean-schedule-desk"] *::before,
  [data-bot="deep-clean-schedule-desk"] *::after {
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

const STATUS_FILTERS: { id: DeepCleanStatus | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'due_soon', label: 'Due ≤21d' },
  { id: 'unrecorded', label: 'Unrecorded' },
  { id: 'fresh', label: 'Fresh' },
];

type HouseFilter = DeepCleanHouseId | 'all';
type CategoryFilter = DeepCleanCategory | 'all';
type StatusFilter = DeepCleanStatus | 'all';

type Draft = {
  house: DeepCleanHouseId;
  category: DeepCleanCategory;
  label: string;
  cadence: string;
  budget: string;
  roomNote: string;
  crewNote: string;
};

function blankDraft(hideLindon: boolean): Draft {
  return {
    house: visibleDeepCleanHouses(hideLindon)[0] ?? 'river',
    category: 'glass_windows',
    label: '',
    cadence: '90',
    budget: '',
    roomNote: '',
    crewNote: '',
  };
}

function readInitial(hideLindon: boolean): DeepCleanState {
  if (typeof window === 'undefined') return emptyDeepCleanSchedule();
  try {
    return loadDeepCleanSchedule(window.localStorage, { hideLindon });
  } catch {
    return emptyDeepCleanSchedule();
  }
}

function parseWholeDollars(text: string): number | null | 'bad' {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (!/^\d+$/.test(trimmed)) return 'bad';
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value > 1_000_000) return 'bad';
  return value;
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

function statusTone(status: DeepCleanStatus): string {
  if (status === 'overdue' || status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'fresh') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function DeepCleanStatusChart({ houses }: { houses: readonly DeepCleanHouseReadiness[] }) {
  const width = 720;
  const barX = 236;
  const barW = 460;
  const rowH = 36;
  const height = Math.max(72, 24 + houses.length * rowH);
  const max = Math.max(1, ...houses.map((house) => house.total));
  const described = houses
    .map(
      (house) =>
        `${house.label}: ${house.overdue} overdue, ${house.dueSoon} due soon, ${house.unrecorded} unrecorded, ${house.fresh} fresh`,
    )
    .join('. ');
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={described || 'Per-house deep-clean status'}
      className="mt-3 w-full"
      data-bot="deep-clean-chart"
    >
      <title>Per-house deep-clean status</title>
      {houses.map((house, index) => {
        const y = 28 + index * rowH;
        const segments = [
          { key: 'overdue', count: house.overdue, fill: 'var(--uml-gold)', opacity: 1 },
          { key: 'due', count: house.dueSoon, fill: 'var(--uml-gold)', opacity: 0.55 },
          { key: 'open', count: house.unrecorded, fill: 'var(--uml-glacier)', opacity: 0.4 },
          { key: 'fresh', count: house.fresh, fill: 'var(--uml-glacier)', opacity: 1 },
        ];
        let cursor = barX;
        return (
          <g key={house.house}>
            <text x={0} y={y} fill="var(--uml-ink)" fontSize="12">
              {house.label}
            </text>
            <rect x={barX} y={y - 12} width={barW} height={16} rx={4} fill="var(--uml-glacier)" opacity={0.15} />
            {segments.map((segment) => {
              const span = (segment.count / max) * barW;
              const x = cursor;
              cursor += span;
              if (span <= 0) return null;
              return (
                <rect
                  key={segment.key}
                  x={x}
                  y={y - 12}
                  width={span}
                  height={16}
                  fill={segment.fill}
                  opacity={segment.opacity}
                />
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

function TaskRow({
  task,
  onMark,
  onCommit,
  onRemove,
}: {
  task: ListedDeepCleanTask;
  onMark: (id: string) => void;
  onCommit: (draft: DeepCleanTaskDraft) => void;
  onRemove: (id: string) => void;
}) {
  const [budget, setBudget] = React.useState(task.estimatedUsd == null ? '' : String(task.estimatedUsd));
  const [room, setRoom] = React.useState(task.roomNote);
  const [crew, setCrew] = React.useState(task.crewNote);
  React.useEffect(() => {
    setBudget(task.estimatedUsd == null ? '' : String(task.estimatedUsd));
    setRoom(task.roomNote);
    setCrew(task.crewNote);
  }, [task.id, task.estimatedUsd, task.roomNote, task.crewNote]);

  function commit() {
    const money = parseWholeDollars(budget);
    if (money === 'bad') {
      onCommit({
        id: task.id,
        house: task.house,
        category: task.category,
        label: task.label,
        cadenceDays: task.cadenceDays,
        lastCompletedIso: task.lastCompletedIso,
        estimatedUsd: budget.trim(),
        roomNote: room,
        crewNote: crew,
      });
      return;
    }
    if (money === task.estimatedUsd && room === task.roomNote && crew === task.crewNote) return;
    onCommit({
      id: task.id,
      house: task.house,
      category: task.category,
      label: task.label,
      cadenceDays: task.cadenceDays,
      lastCompletedIso: task.lastCompletedIso,
      estimatedUsd: money,
      roomNote: room,
      crewNote: crew,
    });
  }

  const tone = statusTone(task.status);
  return (
    <article
      data-bot="deep-clean-task"
      data-id={task.id}
      data-house={task.house}
      data-category={task.category}
      data-status={task.status}
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      style={{ borderLeft: `3px solid ${tone}` }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
            {task.houseLabel} · {task.categoryLabel}
          </p>
          <h3 className="font-display mt-1 text-2xl">{task.label}</h3>
        </div>
        <p className="text-xs uppercase tracking-[0.16em]" style={{ color: tone }} data-status={task.status}>
          {task.statusLabel}
        </p>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        Every {task.cadenceDays} days
        {task.lastCompletedIso ? ` · Last completed ${task.lastCompletedIso}` : ' · Completion not recorded'}
        {task.daysRemaining != null ? ` · ${task.daysRemaining} days remaining` : ''}
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Budget, whole dollars
          <input
            className={field}
            data-bot={`deep-clean-budget-${task.id}`}
            inputMode="numeric"
            value={budget}
            placeholder="Leave blank"
            onChange={(event) => setBudget(event.target.value)}
            onBlur={commit}
          />
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Room note
          <input
            className={field}
            data-bot={`deep-clean-room-${task.id}`}
            value={room}
            onChange={(event) => setRoom(event.target.value)}
            onBlur={commit}
          />
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Crew note
          <input
            className={field}
            data-bot={`deep-clean-crew-${task.id}`}
            value={crew}
            onChange={(event) => setCrew(event.target.value)}
            onBlur={commit}
          />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot={`deep-clean-mark-${task.id}`} className={chipOn} onClick={() => onMark(task.id)}>
          Mark completed today
        </button>
        <button type="button" data-bot={`deep-clean-remove-${task.id}`} className={chipIdle} onClick={() => onRemove(task.id)}>
          Remove
        </button>
      </div>
    </article>
  );
}

export function DeepCleanScheduleDesk({ hideLindon = false, todayIso }: DeepCleanScheduleDeskProps) {
  const today = React.useMemo(() => resolveDeepCleanToday(todayIso), [todayIso]);
  const [state, setState] = React.useState<DeepCleanState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>('all');
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon));
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleDeepCleanHouses(hideLindon);
  const query = React.useMemo(
    () => ({
      hideLindon,
      todayIso: today,
      house: activeHouse,
      category,
      status: statusFilter,
    }),
    [hideLindon, today, activeHouse, category, statusFilter],
  );
  const portfolio = React.useMemo(() => summarizeDeepClean(state, { hideLindon, todayIso: today }), [state, hideLindon, today]);
  const tasks = React.useMemo(() => listDeepCleanTasks(state, query), [state, query]);
  const brief = React.useMemo(() => buildDeepCleanCrewBrief(state, query), [state, query]);
  const placed = React.useMemo(() => new Set(state.map((task) => task.id)), [state]);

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
    setStatusFilter('all');
    setDraft(blankDraft(hideLindon));
    setNotice('');
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveDeepCleanSchedule(window.localStorage, state, { hideLindon });
  }, [state, hideLindon]);

  function onPack(id: DeepCleanHouseId) {
    const result = applyDeepCleanPack(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(deepCleanRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice(result.added === 0 ? 'That starter pack is already on the desk.' : `Added ${result.added} tasks.`);
  }

  function onMark(id: string) {
    const result = markDeepCleanedToday(state, id, today, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(deepCleanRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Marked completed today.');
  }

  function onCommit(next: DeepCleanTaskDraft) {
    if (typeof next.estimatedUsd === 'string' && next.estimatedUsd.trim() !== '' && !/^\d+$/.test(next.estimatedUsd.trim())) {
      setNotice('Enter a whole-dollar amount, or leave the budget blank.');
      return;
    }
    const result = saveDeepCleanTask(state, next, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(deepCleanRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Task updated.');
  }

  function onRemove(id: string) {
    const result = removeDeepCleanTask(state, id, { hideLindon });
    if (!result.ok) {
      setNotice(deepCleanRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Task removed.');
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const money = parseWholeDollars(draft.budget);
    if (money === 'bad') {
      setNotice('Enter a whole-dollar amount, or leave the budget blank.');
      return;
    }
    const result = saveDeepCleanTask(
      state,
      {
        house: draft.house,
        category: draft.category,
        label: draft.label,
        cadenceDays: draft.cadence,
        lastCompletedIso: '',
        estimatedUsd: money,
        roomNote: draft.roomNote,
        crewNote: draft.crewNote,
      },
      { hideLindon, todayIso: today },
    );
    if (!result.ok) {
      setNotice(deepCleanRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setDraft({ ...blankDraft(hideLindon), house: draft.house, category: draft.category, cadence: draft.cadence });
    setNotice('Task added.');
  }

  function exportCsv() {
    download(`uml-deep-clean-${today}.csv`, 'text/csv;charset=utf-8', exportDeepCleanCsv(state, query));
  }

  function exportJson() {
    download(`uml-deep-clean-${today}.json`, 'application/json;charset=utf-8', exportDeepCleanJson(state, query));
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Crew scope brief copied.');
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
      setNotice(fallback ? 'Crew scope brief copied.' : 'Clipboard was blocked. The brief is selected in the box.');
    }
  }

  const budgetLabel = portfolio.priced > 0 ? `${portfolio.budgetUsd} USD entered` : 'Not entered';

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="deep-clean-schedule-desk"
      data-storage-key={DEEP_CLEAN_STORAGE_KEY}
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-empty={portfolio.total === 0 ? 'yes' : 'no'}
      aria-label="Deep-clean schedule desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Deep-clean schedule</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{deepCleanDeskLead(hideLindon)}</p>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3" data-bot="deep-clean-kpis" aria-label="Deep-clean summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="deep-clean-kpi-total" data-count={portfolio.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Tasks</p>
          <p className="uml-num mt-1 text-3xl">{portfolio.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="deep-clean-kpi-overdue" data-count={portfolio.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{portfolio.overdue}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="deep-clean-kpi-due-soon" data-count={portfolio.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due ≤21d</p>
          <p className="uml-num mt-1 text-3xl">{portfolio.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="deep-clean-kpi-unrecorded" data-count={portfolio.unrecorded}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unrecorded</p>
          <p className="uml-num mt-1 text-3xl">{portfolio.unrecorded}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="deep-clean-kpi-fresh" data-count={portfolio.fresh}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Fresh</p>
          <p className="uml-num mt-1 text-3xl">{portfolio.fresh}</p>
        </div>
        <div
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
          data-bot="deep-clean-kpi-budget"
          data-priced={portfolio.priced}
          data-unpriced={portfolio.unpriced}
          data-budget={portfolio.budgetUsd}
        >
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Budget entered</p>
          <p className="uml-num mt-1 text-3xl">{budgetLabel}</p>
          <p className="mt-1 text-xs text-[var(--uml-muted)]">{portfolio.unpriced} unpriced</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        Due soon means {DEEP_CLEAN_DUE_SOON_DAYS} days or fewer remain. Overdue means the last completion is older than the cadence. Unrecorded means there is no completion date.
      </p>

      <div className="mt-6">
        <h3 className="font-display text-2xl">Per-house deep-clean status</h3>
        <DeepCleanStatusChart houses={portfolio.houses} />
        <ul className="mt-3 flex flex-wrap gap-4 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          <li className="inline-flex items-center gap-2">
            <span className="deep-clean-gold inline-block h-2.5 w-2.5 rounded-full" /> Overdue
          </li>
          <li className="inline-flex items-center gap-2">
            <span className="deep-clean-gold inline-block h-2.5 w-2.5 rounded-full opacity-60" /> Due ≤21d
          </li>
          <li className="inline-flex items-center gap-2">
            <span className="deep-clean-glacier inline-block h-2.5 w-2.5 rounded-full opacity-50" /> Unrecorded
          </li>
          <li className="inline-flex items-center gap-2">
            <span className="deep-clean-glacier inline-block h-2.5 w-2.5 rounded-full" /> Fresh
          </li>
        </ul>
      </div>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="deep-clean-house-filters">
        <button type="button" data-bot="deep-clean-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`deep-clean-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_LABEL[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="deep-clean-category-filters">
        <button type="button" data-bot="deep-clean-category-all" aria-pressed={category === 'all'} className={category === 'all' ? chipOn : chipIdle} onClick={() => setCategory('all')}>
          All categories
        </button>
        {DEEP_CLEAN_CATEGORIES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`deep-clean-category-${id}`}
            aria-pressed={category === id}
            className={category === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="deep-clean-status-filters">
        {STATUS_FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            data-bot={`deep-clean-status-${item.id}`}
            aria-pressed={statusFilter === item.id}
            className={statusFilter === item.id ? chipOn : chipIdle}
            onClick={() => setStatusFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="deep-clean-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy crew scope brief'}
        </button>
        <button type="button" data-bot="deep-clean-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Download CSV
        </button>
        <button type="button" data-bot="deep-clean-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          JSON
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="deep-clean-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="deep-clean-brief"
        aria-label="Crew scope brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8" data-bot="deep-clean-packs">
        <h3 className="font-display text-2xl">Load house starter pack</h3>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">
          One click adds the published scopes for that house. Completion dates and budget estimates stay blank.
        </p>
        <div className={`mt-4 grid gap-4 ${houses.length > 2 ? 'lg:grid-cols-3' : 'sm:grid-cols-2'}`}>
          {houses.map((id) => {
            const starters = deepCleanStarterTasks(id, { hideLindon });
            const remaining = starters.filter((task) => !placed.has(task.id)).length;
            return (
              <div key={id} className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot={`deep-clean-pack-card-${id}`}>
                <h4 className="font-display text-xl">{HOUSE_LABEL[id]}</h4>
                <ul className="mt-3 space-y-2">
                  {starters.map((task) => (
                    <li key={task.id} className="text-sm leading-5">
                      {task.label}
                      <span className="text-[var(--uml-muted)]"> · {task.cadenceDays}d</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  data-bot={`deep-clean-pack-${id}`}
                  data-remaining={remaining}
                  className={`${chipOn} mt-4`}
                  disabled={remaining === 0}
                  onClick={() => onPack(id)}
                >
                  {remaining === 0 ? 'Pack is on the desk' : `Load ${HOUSE_LABEL[id]} starter pack`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <form className="mt-8 rounded-2xl border border-[var(--uml-line)] p-4" data-bot="deep-clean-add" onSubmit={onAdd}>
        <h3 className="font-display text-2xl">Add custom task</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            House
            <select
              className={field}
              data-bot="deep-clean-add-house"
              value={draft.house}
              onChange={(event) => setDraft({ ...draft, house: event.target.value as DeepCleanHouseId })}
            >
              {houses.map((id) => (
                <option key={id} value={id}>
                  {HOUSE_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Category
            <select
              className={field}
              data-bot="deep-clean-add-category"
              value={draft.category}
              onChange={(event) => setDraft({ ...draft, category: event.target.value as DeepCleanCategory })}
            >
              {DEEP_CLEAN_CATEGORIES.map((id) => (
                <option key={id} value={id}>
                  {CATEGORY_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
            Task
            <input
              className={field}
              data-bot="deep-clean-add-label"
              value={draft.label}
              onChange={(event) => setDraft({ ...draft, label: event.target.value })}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Cadence, days
            <input
              className={field}
              data-bot="deep-clean-add-cadence"
              inputMode="numeric"
              value={draft.cadence}
              onChange={(event) => setDraft({ ...draft, cadence: event.target.value })}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Budget, whole dollars
            <input
              className={field}
              data-bot="deep-clean-add-budget"
              inputMode="numeric"
              placeholder="Leave blank"
              value={draft.budget}
              onChange={(event) => setDraft({ ...draft, budget: event.target.value })}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Room note
            <input
              className={field}
              data-bot="deep-clean-add-room"
              value={draft.roomNote}
              onChange={(event) => setDraft({ ...draft, roomNote: event.target.value })}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Crew note
            <input
              className={field}
              data-bot="deep-clean-add-crew"
              value={draft.crewNote}
              onChange={(event) => setDraft({ ...draft, crewNote: event.target.value })}
            />
          </label>
        </div>
        <button type="submit" data-bot="deep-clean-add-submit" className={`${chipOn} mt-4`}>
          Add task
        </button>
      </form>

      <section className="mt-8 space-y-4" data-bot="deep-clean-tasks">
        <h3 className="font-display text-2xl">Tasks</h3>
        <p className="text-sm text-[var(--uml-muted)]">{tasks.length} shown</p>
        {tasks.length === 0 ? (
          <p className="text-sm leading-6 text-[var(--uml-muted)]" data-bot="deep-clean-empty">
            {portfolio.total === 0
              ? 'No deep-clean tasks yet. Load a starter pack or add one task.'
              : 'No tasks match these filters.'}
          </p>
        ) : (
          tasks.map((task) => (
            <TaskRow key={task.id} task={task} onMark={onMark} onCommit={onCommit} onRemove={onRemove} />
          ))
        )}
      </section>
    </section>
  );
}
