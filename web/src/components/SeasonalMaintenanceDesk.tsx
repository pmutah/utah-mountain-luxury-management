import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Download, Droplets, Leaf, Snowflake, Sun } from 'lucide-react';
import {
  COMPLETION_STORAGE_KEY,
  HOUSE_LABEL,
  MAINTENANCE_SEASONS,
  RIVER_WING_SCOPES,
  SEASON_LABEL,
  WING_LABEL,
  buildMaintenanceYear,
  evaluatePlowDispatch,
  filterTasks,
  listOverdue,
  listUpcoming,
  maintenanceHouses,
  parseCompletionLog,
  readSnow48In,
  snow48FromConditions,
  taskTiming,
  tasksToCsv,
  tasksToJson,
  withCompletion,
  withoutCompletion,
  type CompletionLog,
  type MaintenanceHouseId,
  type MaintenanceSeason,
  type RiverWingScope,
  type ScheduledTask,
  type TaskTiming,
} from '../lib/seasonal-maintenance';
import { currentDayIso } from '../lib/months';

type HouseFilter = 'all' | MaintenanceHouseId;
type WingFilter = 'all' | RiverWingScope;
type SeasonFilter = 'all' | MaintenanceSeason;

const SEASON_ICON = {
  winter: Snowflake,
  spring: Droplets,
  summer: Sun,
  fall: Leaf,
} as const;

function loadLog(): CompletionLog {
  try {
    return parseCompletionLog(window.localStorage.getItem(COMPLETION_STORAGE_KEY));
  } catch {
    return {};
  }
}

function saveLog(log: CompletionLog) {
  try {
    window.localStorage.setItem(COMPLETION_STORAGE_KEY, JSON.stringify({ completed: log }));
  } catch {
    // The in-memory log still works for this visit when storage is blocked.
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

function parseTypedInches(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  return readSnow48In(Number(trimmed));
}

function chipClass(pressed: boolean): string {
  return pressed
    ? 'uml-nav border-[var(--uml-gold)] bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]'
    : 'uml-nav';
}

function statusClass(timing: TaskTiming): string {
  if (timing === 'overdue') return 'text-[var(--uml-danger)]';
  if (timing === 'due') return 'text-[var(--uml-gold)]';
  if (timing === 'completed') return 'text-[var(--uml-success)]';
  return 'text-[var(--uml-glacier)]';
}

function statusLabel(timing: TaskTiming): string {
  if (timing === 'overdue') return 'Overdue';
  if (timing === 'due') return 'Due this month';
  if (timing === 'completed') return 'Completed';
  return 'Upcoming';
}

/**
 * Side 1 owner desk for seasonal maintenance, plow dispatch, and completion export.
 * Lindon drops out entirely when `hideLindon` is set.
 */
export function SeasonalMaintenanceDesk({ hideLindon = false }: { hideLindon?: boolean }) {
  const asOf = currentDayIso();
  const todayYear = Number(asOf.slice(0, 4)) || 2026;
  const [year, setYear] = useState(todayYear);
  const [house, setHouse] = useState<HouseFilter>('all');
  const [wing, setWing] = useState<WingFilter>('all');
  const [season, setSeason] = useState<SeasonFilter>('all');
  const [log, setLog] = useState<CompletionLog>({});
  const [storageReady, setStorageReady] = useState(false);
  const [snowText, setSnowText] = useState('');
  const [snowTouched, setSnowTouched] = useState(false);
  const [liveSnow, setLiveSnow] = useState<number | null>(null);
  const [liveNote, setLiveNote] = useState('Checking the 48-hour snowfall.');

  useEffect(() => {
    setLog(loadLog());
    setStorageReady(true);
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    saveLog(log);
  }, [log, storageReady]);

  useEffect(() => {
    if (hideLindon && house === 'lindon') setHouse('all');
  }, [hideLindon, house]);

  useEffect(() => {
    let cancel = false;
    void fetch('/api/public/conditions', { headers: { Accept: 'application/json' } })
      .then(async (res) => (res.ok ? ((await res.json()) as unknown) : null))
      .then((body) => {
        if (cancel) return;
        const inches = snow48FromConditions(body);
        setLiveSnow(inches);
        setLiveNote(
          inches === null
            ? 'The 48-hour snowfall reading is unread.'
            : '48-hour snowfall from the public conditions feed.',
        );
      })
      .catch(() => {
        if (cancel) return;
        setLiveSnow(null);
        setLiveNote('The 48-hour snowfall reading is unread.');
      });
    return () => {
      cancel = true;
    };
  }, []);

  const typedSnow = snowTouched ? parseTypedInches(snowText) : liveSnow;
  const snowInvalid = snowTouched && snowText.trim() !== '' && typedSnow === null;
  const dispatch = useMemo(
    () => evaluatePlowDispatch(typedSnow, { hideLindon }),
    [typedSnow, hideLindon],
  );

  const wingFilter: WingFilter = house === 'ranch' || house === 'lindon' ? 'all' : wing;
  const tasks = useMemo(
    () =>
      filterTasks(buildMaintenanceYear(year, { hideLindon }), {
        house,
        wing: wingFilter,
        season,
        hideLindon,
      }),
    [year, house, wingFilter, season, hideLindon],
  );

  const overdue = useMemo(() => listOverdue(tasks, asOf, log), [tasks, asOf, log]);
  const upcomingAll = useMemo(() => listUpcoming(tasks, asOf, log), [tasks, asOf, log]);
  const due = upcomingAll.filter((task) => taskTiming(task.dueOn, asOf, log[task.id]) === 'due');
  const upcoming = upcomingAll.filter((task) => taskTiming(task.dueOn, asOf, log[task.id]) === 'upcoming');
  const completed = tasks.filter((task) => log[task.id]);

  const toggle = (taskId: string) => {
    setLog((current) => {
      if (current[taskId]) return withoutCompletion(current, taskId);
      return withCompletion(current, taskId, new Date().toISOString());
    });
  };

  const exportView = (kind: 'csv' | 'json') => {
    const stamp = asOf;
    if (kind === 'csv') {
      download(`seasonal-maintenance-${year}.csv`, 'text/csv;charset=utf-8', tasksToCsv(tasks, log, stamp));
      return;
    }
    download(
      `seasonal-maintenance-${year}.json`,
      'application/json;charset=utf-8',
      tasksToJson(tasks, log, stamp),
    );
  };

  const houses = maintenanceHouses({ hideLindon });

  return (
    <section
      data-bot="seasonal-maintenance-desk"
      data-hide-lindon={hideLindon ? 'true' : 'false'}
      data-as-of={asOf}
      className="uml-panel rounded-3xl p-4 sm:p-5"
      aria-label="Seasonal maintenance"
    >
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="uml-kicker">Side 1 · Owner operations</p>
          <h2 className="mt-1 text-xl text-[var(--uml-ink)]">Seasonal mountain maintenance</h2>
          <p className="mt-1 max-w-2xl text-sm text-[var(--uml-muted)]">
            Preventive work from the published house list, on a 12-month calendar. A 2 inch snowfall
            dispatches plow and de-ice. Canyon road status is not reported here.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="seasonal-export-csv"
            className="uml-nav border-[var(--uml-line)]"
            onClick={() => exportView('csv')}
          >
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            CSV
          </button>
          <button
            type="button"
            data-bot="seasonal-export-json"
            className="uml-nav border-[var(--uml-line)]"
            onClick={() => exportView('json')}
          >
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            JSON
          </button>
        </div>
      </header>

      <div
        className={`mt-4 rounded-2xl border p-4 ${dispatch.ready ? 'border-[var(--uml-gold)] bg-[var(--uml-surface-2)]' : 'border-[var(--uml-line)]'}`}
        data-bot="seasonal-plow-panel"
        data-ready={dispatch.ready ? 'true' : 'false'}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="uml-kicker flex items-center gap-2">
              <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
              Snow plow and de-ice
            </p>
            <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="seasonal-plow-reason">
              {dispatch.reason}
            </p>
            <p className="mt-1 text-xs text-[var(--uml-muted)]">{liveNote}</p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs ${dispatch.ready ? 'bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]' : 'border border-[var(--uml-line)] text-[var(--uml-muted)]'}`}
          >
            {dispatch.checklistMode === 'dispatch' ? 'Dispatch' : 'Standby'}
          </span>
        </div>
        <label className="mt-3 block max-w-xs text-sm text-[var(--uml-ink)]">
          <span className="uml-kicker">48-hour snowfall, inches</span>
          <input
            data-bot="seasonal-snow-input"
            inputMode="decimal"
            autoComplete="off"
            value={snowTouched ? snowText : liveSnow === null ? '' : String(liveSnow)}
            placeholder="Unread"
            onChange={(event) => {
              setSnowTouched(true);
              setSnowText(event.target.value);
            }}
            className="mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-[var(--uml-ink)]"
          />
        </label>
        {snowInvalid ? (
          <p className="mt-2 text-xs text-[var(--uml-danger)]">Enter the snowfall total as a number of inches.</p>
        ) : null}
        <ul className="mt-3 grid gap-2 text-sm text-[var(--uml-ink)]" data-bot="seasonal-plow-checklist">
          {dispatch.checklist.map((item) => (
            <li key={item.id} data-house={item.house} data-grounds={item.grounds} className="flex gap-2">
              <span className="text-[var(--uml-gold)]" aria-hidden="true">
                ·
              </span>
              <span>
                <span className="text-[var(--uml-muted)]">{HOUSE_LABEL[item.house]}. </span>
                {item.label}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Year" data-bot="seasonal-filter-year">
        {[todayYear - 1, todayYear, todayYear + 1].map((value) => (
          <button
            key={value}
            type="button"
            className={chipClass(year === value)}
            aria-pressed={year === value}
            onClick={() => setYear(value)}
          >
            {value}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="House" data-bot="seasonal-filter-house">
        <button type="button" className={chipClass(house === 'all')} aria-pressed={house === 'all'} onClick={() => setHouse('all')}>
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`seasonal-house-${id}`}
            className={chipClass(house === id)}
            aria-pressed={house === id}
            onClick={() => setHouse(id)}
          >
            {HOUSE_LABEL[id]}
          </button>
        ))}
      </div>

      {house === 'all' || house === 'river' ? (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="River wing" data-bot="seasonal-filter-wing">
          <button type="button" className={chipClass(wing === 'all')} aria-pressed={wing === 'all'} onClick={() => setWing('all')}>
            All wings
          </button>
          {RIVER_WING_SCOPES.map((id) => (
            <button
              key={id}
              type="button"
              data-bot={`seasonal-wing-${id}`}
              className={chipClass(wing === id)}
              aria-pressed={wing === id}
              onClick={() => setWing(id)}
            >
              {WING_LABEL[id]}
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Season" data-bot="seasonal-filter-season">
        <button type="button" className={chipClass(season === 'all')} aria-pressed={season === 'all'} onClick={() => setSeason('all')}>
          All seasons
        </button>
        {MAINTENANCE_SEASONS.map((id) => {
          const Icon = SEASON_ICON[id];
          return (
            <button
              key={id}
              type="button"
              data-bot={`seasonal-season-${id}`}
              className={chipClass(season === id)}
              aria-pressed={season === id}
              onClick={() => setSeason(id)}
            >
              <Icon className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              {SEASON_LABEL[id]}
            </button>
          );
        })}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <TaskColumn
          bot="seasonal-overdue"
          title="Overdue"
          tone="text-[var(--uml-danger)]"
          icon={<AlertCircle className="h-4 w-4" aria-hidden="true" />}
          tasks={overdue}
          asOf={asOf}
          log={log}
          onToggle={toggle}
          empty="Nothing overdue in this view."
        />
        <TaskColumn
          bot="seasonal-due"
          title="Due this month"
          tone="text-[var(--uml-gold)]"
          tasks={due}
          asOf={asOf}
          log={log}
          onToggle={toggle}
          empty="Nothing due this month in this view."
        />
        <TaskColumn
          bot="seasonal-upcoming"
          title="Upcoming"
          tone="text-[var(--uml-glacier)]"
          tasks={upcoming}
          asOf={asOf}
          log={log}
          onToggle={toggle}
          empty="No later month in this year is still ahead. Switch the year to see the next calendar."
        />
      </div>

      <details className="mt-4 rounded-2xl border border-[var(--uml-line)] p-4" data-bot="seasonal-completed">
        <summary className="cursor-pointer text-sm text-[var(--uml-ink)]">Completed ({completed.length})</summary>
        <div className="mt-3 grid gap-3">
          {completed.length === 0 ? (
            <p className="text-sm text-[var(--uml-muted)]">No completed tasks in this view.</p>
          ) : (
            completed.map((task) => (
              <TaskCard key={task.id} task={task} asOf={asOf} completedAt={log[task.id] ?? null} onToggle={toggle} />
            ))
          )}
        </div>
      </details>
    </section>
  );
}

function TaskColumn({
  bot,
  title,
  tone,
  icon,
  tasks,
  asOf,
  log,
  onToggle,
  empty,
}: {
  bot: string;
  title: string;
  tone: string;
  icon?: ReactNode;
  tasks: readonly ScheduledTask[];
  asOf: string;
  log: CompletionLog;
  onToggle: (taskId: string) => void;
  empty: string;
}) {
  return (
    <div data-bot={bot}>
      <h3 className={`flex items-center gap-2 text-sm ${tone}`}>
        {icon}
        {title} ({tasks.length})
      </h3>
      <div className="mt-2 grid gap-3">
        {tasks.length === 0 ? (
          <p className="text-sm text-[var(--uml-muted)]">{empty}</p>
        ) : (
          tasks.map((task) => (
            <TaskCard key={task.id} task={task} asOf={asOf} completedAt={log[task.id] ?? null} onToggle={onToggle} />
          ))
        )}
      </div>
    </div>
  );
}

function TaskCard({
  task,
  asOf,
  completedAt,
  onToggle,
}: {
  task: ScheduledTask;
  asOf: string;
  completedAt: string | null;
  onToggle: (taskId: string) => void;
}) {
  const timing = taskTiming(task.dueOn, asOf, completedAt);
  return (
    <article
      data-bot="seasonal-task"
      data-house={task.house}
      data-wing={task.wing ?? ''}
      data-season={task.season}
      data-status={timing}
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4"
    >
      <p className="uml-kicker">
        {HOUSE_LABEL[task.house]}
        {task.wing ? ` · ${WING_LABEL[task.wing]}` : ''}
        {` · ${SEASON_LABEL[task.season]}`}
      </p>
      <h4 className="mt-1 text-base text-[var(--uml-ink)]">{task.title}</h4>
      <p className={`mt-1 text-xs ${statusClass(timing)}`}>{statusLabel(timing)} · due {task.dueOn}</p>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">{task.detail}</p>
      <p className="mt-2 text-xs text-[var(--uml-muted)]">Published: {task.grounds}</p>
      <ul className="mt-2 grid gap-1 text-sm text-[var(--uml-ink)]">
        {task.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ul>
      {completedAt ? (
        <p className="mt-2 text-xs text-[var(--uml-success)]">Completed {completedAt.slice(0, 16).replace('T', ' ')}</p>
      ) : null}
      <button
        type="button"
        data-bot="seasonal-task-toggle"
        className="uml-gold-btn mt-3 rounded-full px-3 py-2 text-xs"
        onClick={() => onToggle(task.id)}
      >
        <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
        {timing === 'completed' ? 'Clear completion' : 'Mark complete'}
      </button>
    </article>
  );
}
