/**
 * Side 1 owner desk for guest feedback and the property improvement loop.
 *
 * Alpine Pine and Fresh Snow both read `--uml-*` tokens. The log starts empty.
 * A session with `hideLindon` never lists that house.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Copy, Download, Trash2 } from 'lucide-react';
import { currentDayIso } from '../lib/months';
import {
  HOUSE_LABEL,
  HOUSE_PILL,
  PRIORITY_LABEL,
  REVIEW_PRIORITIES,
  REVIEW_SOURCES,
  REVIEW_STATUSES,
  REVIEW_THEMES,
  SOURCE_LABEL,
  STATUS_LABEL,
  THEME_LABEL,
  advanceReviewStatus,
  deleteReviewAction,
  emptyReviewLog,
  houseImprovementGrounds,
  improvementActionBrief,
  isIsoDate,
  loadReviewActions,
  presentReviewDesk,
  reviewActionsCsv,
  reviewActionsJson,
  reviewDeskLead,
  reviewRefusalMessage,
  reviewTextFitsHouse,
  saveReviewActions,
  upsertReviewAction,
  visibleReviewHouses,
  type ReviewAction,
  type ReviewActionLog,
  type ReviewHouseId,
  type ReviewPriorityId,
  type ReviewSourceId,
  type ReviewStatusId,
  type ReviewThemeId,
} from '../lib/review-actions';

export type ReviewActionDeskProps = {
  hideLindon?: boolean;
  todayIso?: string;
};

type HouseFilter = ReviewHouseId | 'all';
type ThemeFilter = ReviewThemeId | 'all';
type StatusFilter = ReviewStatusId | 'all';
type PriorityFilter = ReviewPriorityId | 'all';

type FormState = {
  id: string;
  house: ReviewHouseId;
  theme: ReviewThemeId;
  source: ReviewSourceId;
  priority: ReviewPriorityId;
  status: ReviewStatusId;
  loggedDateIso: string;
  feedbackSummary: string;
  actionPlan: string;
};

const DESK_CSS = `
[data-bot="review-action-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-bg);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="review-action-desk"] button,
[data-bot="review-action-desk"] input,
[data-bot="review-action-desk"] select,
[data-bot="review-action-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
[data-bot="review-action-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="review-action-desk"] *,
  [data-bot="review-action-desk"] *::before,
  [data-bot="review-action-desk"] *::after {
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

function blankForm(house: ReviewHouseId, today: string): FormState {
  return {
    id: '',
    house,
    theme: 'sleep_comfort',
    source: 'direct_note',
    priority: 'medium',
    status: 'logged',
    loggedDateIso: today,
    feedbackSummary: '',
    actionPlan: '',
  };
}

function toForm(item: ReviewAction): FormState {
  return {
    id: item.id,
    house: item.house,
    theme: item.theme,
    source: item.source,
    priority: item.priority,
    status: item.status,
    loggedDateIso: item.loggedDateIso,
    feedbackSummary: item.feedbackSummary,
    actionPlan: item.actionPlan,
  };
}

function readInitial(hideLindon: boolean): ReviewActionLog {
  if (typeof window === 'undefined') return emptyReviewLog();
  return loadReviewActions(window.localStorage, { hideLindon });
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

export function ReviewActionDesk({ hideLindon = false, todayIso }: ReviewActionDeskProps) {
  const today = todayIso && isIsoDate(todayIso) ? todayIso : currentDayIso();
  const [log, setLog] = useState<ReviewActionLog>(() => readInitial(hideLindon));
  const [houseFilter, setHouseFilter] = useState<HouseFilter>('all');
  const [themeFilter, setThemeFilter] = useState<ThemeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [form, setForm] = useState<FormState>(() => blankForm('river', today));
  const [activeId, setActiveId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const hideRef = useRef(hideLindon);
  const briefRef = useRef<HTMLTextAreaElement>(null);
  const pendingSelect = useRef(false);

  const houses = visibleReviewHouses(hideLindon);
  const activeHouse: HouseFilter = hideLindon && houseFilter === 'lindon' ? 'all' : houseFilter;
  const deskHouse = houses.includes(form.house) ? form.house : (houses[0] ?? 'river');
  const query = useMemo(
    () => ({
      hideLindon,
      house: activeHouse,
      theme: themeFilter,
      status: statusFilter,
      priority: priorityFilter,
      todayIso: today,
    }),
    [hideLindon, activeHouse, themeFilter, statusFilter, priorityFilter, today],
  );
  const desk = useMemo(() => presentReviewDesk(log, query), [log, query]);
  const brief = useMemo(() => improvementActionBrief(log, query), [log, query]);
  const feedbackFits = reviewTextFitsHouse(deskHouse, form.feedbackSummary);
  const planFits = reviewTextFitsHouse(deskHouse, form.actionPlan);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (hideRef.current !== hideLindon) {
      hideRef.current = hideLindon;
      setHouseFilter('all');
      setThemeFilter('all');
      setStatusFilter('all');
      setPriorityFilter('all');
      setActiveId(null);
      setForm(blankForm('river', today));
      setLog(readInitial(hideLindon));
      return;
    }
    saveReviewActions(window.localStorage, log, { hideLindon });
  }, [log, hideLindon, today]);

  useEffect(() => {
    if (!pendingSelect.current) return;
    pendingSelect.current = false;
    briefRef.current?.focus();
    briefRef.current?.select();
  }, [brief, notice]);

  function edit(item: ReviewAction) {
    setForm(toForm(item));
    setActiveId(item.id);
    setNotice('');
  }

  function advance(id: string) {
    const result = advanceReviewStatus(log, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(reviewRefusalMessage(result.reason));
      return;
    }
    setLog(result.log);
    setActiveId(id);
    if (form.id === id) setForm((current) => ({ ...current, status: result.item.status }));
    setNotice(`Status is now ${STATUS_LABEL[result.item.status]}.`);
  }

  function remove(id: string) {
    const result = deleteReviewAction(log, id, { hideLindon });
    if (!result.ok) {
      setNotice(reviewRefusalMessage(result.reason));
      return;
    }
    setLog(result.log);
    if (form.id === id) setForm(blankForm(deskHouse, today));
    if (activeId === id) setActiveId(null);
    setNotice('Improvement removed.');
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = upsertReviewAction(
      log,
      {
        id: form.id || undefined,
        house: deskHouse,
        theme: form.theme,
        source: form.source,
        priority: form.priority,
        status: form.status,
        feedbackSummary: form.feedbackSummary,
        actionPlan: form.actionPlan,
        loggedDateIso: form.loggedDateIso,
      },
      { hideLindon, todayIso: today },
    );
    if (!result.ok) {
      setNotice(reviewRefusalMessage(result.reason));
      return;
    }
    setLog(result.log);
    setForm(toForm(result.item));
    setActiveId(result.item.id);
    setNotice(form.id ? 'Improvement updated.' : 'Improvement logged.');
  }

  async function copyBrief() {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setNotice('Copied the owner property-improvement action brief.');
    } catch {
      pendingSelect.current = true;
      briefRef.current?.focus();
      briefRef.current?.select();
      setNotice('Clipboard was blocked. The brief is selected in the box.');
    }
  }

  function exportCsv() {
    download(`uml-review-actions-${today}.csv`, 'text/csv;charset=utf-8', reviewActionsCsv(log, query));
    setNotice('Exported the improvement CSV for this view.');
  }

  function exportJson() {
    download(`uml-review-actions-${today}.json`, 'application/json', reviewActionsJson(log, query));
    setNotice('Exported the improvement JSON for this view.');
  }

  return (
    <section
      data-bot="review-action-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-open={desk.analytics.openCount}
      data-high-open={desk.analytics.highPriorityOpenCount}
      data-closed={desk.analytics.completedVerifiedCount}
      className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Guest feedback and property improvement"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner operations</p>
          <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)]">Guest feedback and continuous improvement</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{reviewDeskLead(hideLindon)}</p>
        </div>
      </header>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat id="open" label="Open" value={String(desk.analytics.openCount)} />
        <Stat id="high" label="High-priority open" value={String(desk.analytics.highPriorityOpenCount)} />
        <Stat id="closed" label="Completed or verified" value={String(desk.analytics.completedVerifiedCount)} />
      </div>

      <h3 className="mt-6 font-display text-2xl text-[var(--uml-ink)]">Theme hotspot ranking</h3>
      <p className="mt-1 text-sm text-[var(--uml-muted)]">Open notes on the houses in this view, ranked by how many are still open.</p>
      <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4" data-bot="review-hotspots">
        {desk.analytics.hotspots.map((spot) => (
          <li
            key={spot.theme}
            data-bot={`review-hotspot-${spot.theme}`}
            data-rank={spot.rank}
            data-open={spot.openCount}
            data-high={spot.highPriorityOpenCount}
            className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-4 py-3"
          >
            <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">Rank {spot.rank}</p>
            <p className="mt-1 font-display text-xl text-[var(--uml-ink)]">{spot.label}</p>
            <p className="mt-1 text-sm text-[var(--uml-muted)]">
              {spot.openCount} open
              {spot.highPriorityOpenCount > 0 ? ` · ${spot.highPriorityOpenCount} high` : ''}
            </p>
          </li>
        ))}
      </ol>

      <h3 className="mt-6 font-display text-2xl text-[var(--uml-ink)]">Published house bounds</h3>
      <ul className="mt-3 space-y-2" data-bot="review-grounds">
        {houses.map((house) => (
          <li key={house} data-bot={`review-grounds-${house}`} className="text-sm leading-6 text-[var(--uml-muted)]">
            <span className="text-[var(--uml-ink)]">{HOUSE_LABEL[house]}. </span>
            {houseImprovementGrounds(house)}.
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
        <FilterChip bot="review-house-all" pressed={activeHouse === 'all'} label="All" onClick={() => setHouseFilter('all')} />
        {houses.map((house) => (
          <FilterChip
            key={house}
            bot={`review-house-${house}`}
            pressed={activeHouse === house}
            label={HOUSE_PILL[house]}
            onClick={() => setHouseFilter(house)}
          />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Theme">
        <FilterChip bot="review-theme-all" pressed={themeFilter === 'all'} label="All themes" onClick={() => setThemeFilter('all')} />
        {REVIEW_THEMES.map((theme) => (
          <FilterChip
            key={theme}
            bot={`review-theme-${theme}`}
            pressed={themeFilter === theme}
            label={THEME_LABEL[theme]}
            onClick={() => setThemeFilter(theme)}
          />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Status">
        <FilterChip bot="review-status-all" pressed={statusFilter === 'all'} label="All statuses" onClick={() => setStatusFilter('all')} />
        {REVIEW_STATUSES.map((status) => (
          <FilterChip
            key={status}
            bot={`review-status-${status}`}
            pressed={statusFilter === status}
            label={STATUS_LABEL[status]}
            onClick={() => setStatusFilter(status)}
          />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Priority">
        <FilterChip bot="review-priority-all" pressed={priorityFilter === 'all'} label="All priorities" onClick={() => setPriorityFilter('all')} />
        {REVIEW_PRIORITIES.map((priority) => (
          <FilterChip
            key={priority}
            bot={`review-priority-${priority}`}
            pressed={priorityFilter === priority}
            label={PRIORITY_LABEL[priority]}
            onClick={() => setPriorityFilter(priority)}
          />
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot="review-copy-brief" className={chipOn} onClick={() => void copyBrief()}>
          <Copy className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
          Copy Owner Property-Improvement Action Brief
        </button>
        <button type="button" data-bot="review-export-csv" className={chipIdle} onClick={exportCsv}>
          <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
          CSV
        </button>
        <button type="button" data-bot="review-export-json" className={chipIdle} onClick={exportJson}>
          <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
          JSON
        </button>
      </div>

      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="review-notice">
          {notice}
        </p>
      ) : null}

      <div className="mt-6 space-y-3" data-bot="review-list">
        {desk.actions.length === 0 ? (
          <p data-bot="review-empty" className="text-sm text-[var(--uml-muted)]">
            No improvements yet. The log starts empty. Nothing here is a sample review.
          </p>
        ) : (
          desk.actions.map((item) => (
            <article
              key={item.id}
              data-bot={`review-action-${item.id}`}
              data-house={item.house}
              data-theme={item.theme}
              data-status={item.status}
              data-priority={item.priority}
              data-open={item.open ? 'yes' : 'no'}
              data-selected={activeId === item.id ? 'yes' : 'no'}
              className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4"
            >
              <button type="button" className="text-left" data-bot={`review-open-${item.id}`} onClick={() => edit(item)}>
                <h3 className="font-display text-2xl text-[var(--uml-ink)]">{item.themeLabel}</h3>
                <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                  {item.pill} · {item.priorityLabel} · {item.statusLabel} · {item.sourceLabel}
                </p>
              </button>
              <p className="mt-3 text-sm leading-6 text-[var(--uml-ink)]">{item.feedbackSummary}</p>
              <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{item.actionPlan || 'No action plan yet.'}</p>
              <p className="mt-2 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                Logged {item.loggedDateIso}
                {item.completedDateIso ? ` · Completed ${item.completedDateIso}` : ''}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  data-bot={`review-advance-${item.id}`}
                  className={chipOn}
                  disabled={item.nextStatus == null}
                  onClick={() => advance(item.id)}
                >
                  {item.nextStatus ? `Advance to ${STATUS_LABEL[item.nextStatus]}` : 'Verified'}
                </button>
                <button type="button" className={chipIdle} onClick={() => edit(item)}>
                  Edit
                </button>
                <button type="button" data-bot={`review-delete-${item.id}`} className={chipIdle} onClick={() => remove(item.id)}>
                  <Trash2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      <form
        data-bot="review-form"
        className="mt-6 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4"
        onSubmit={onSubmit}
        autoComplete="off"
      >
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">{form.id ? 'Edit improvement' : 'Log improvement'}</h3>
        <p className="mt-1 text-sm text-[var(--uml-muted)]">
          Write only what was said, and the fix you will make. {HOUSE_LABEL[deskHouse]}: {houseImprovementGrounds(deskHouse)}.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2" htmlFor="review-form-feedback">
            What was said
            <textarea
              id="review-form-feedback"
              data-bot="review-form-feedback"
              value={form.feedbackSummary}
              onChange={(event) => setForm((current) => ({ ...current, feedbackSummary: event.target.value }))}
              className={`${field} min-h-24 normal-case tracking-normal`}
              maxLength={400}
              required
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2" htmlFor="review-form-plan">
            Action plan
            <textarea
              id="review-form-plan"
              data-bot="review-form-plan"
              value={form.actionPlan}
              onChange={(event) => setForm((current) => ({ ...current, actionPlan: event.target.value }))}
              className={`${field} min-h-20 normal-case tracking-normal`}
              maxLength={800}
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="review-form-house">
            House
            <select
              id="review-form-house"
              data-bot="review-form-house"
              value={deskHouse}
              onChange={(event) => {
                const house = houses.find((item) => item === event.target.value);
                if (!house) return;
                setForm((current) => ({ ...current, house }));
              }}
              className={`${field} normal-case tracking-normal`}
            >
              {houses.map((house) => (
                <option key={house} value={house}>
                  {HOUSE_PILL[house]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="review-form-theme">
            Theme
            <select
              id="review-form-theme"
              data-bot="review-form-theme"
              value={form.theme}
              onChange={(event) => {
                const theme = REVIEW_THEMES.find((item) => item === event.target.value);
                if (!theme) return;
                setForm((current) => ({ ...current, theme }));
              }}
              className={`${field} normal-case tracking-normal`}
            >
              {REVIEW_THEMES.map((theme) => (
                <option key={theme} value={theme}>
                  {THEME_LABEL[theme]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="review-form-source">
            Source
            <select
              id="review-form-source"
              data-bot="review-form-source"
              value={form.source}
              onChange={(event) => {
                const source = REVIEW_SOURCES.find((item) => item === event.target.value);
                if (!source) return;
                setForm((current) => ({ ...current, source }));
              }}
              className={`${field} normal-case tracking-normal`}
            >
              {REVIEW_SOURCES.map((source) => (
                <option key={source} value={source}>
                  {SOURCE_LABEL[source]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="review-form-priority">
            Priority
            <select
              id="review-form-priority"
              data-bot="review-form-priority"
              value={form.priority}
              onChange={(event) => {
                const priority = REVIEW_PRIORITIES.find((item) => item === event.target.value);
                if (!priority) return;
                setForm((current) => ({ ...current, priority }));
              }}
              className={`${field} normal-case tracking-normal`}
            >
              {REVIEW_PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {PRIORITY_LABEL[priority]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="review-form-status">
            Status
            <select
              id="review-form-status"
              data-bot="review-form-status"
              value={form.status}
              onChange={(event) => {
                const status = REVIEW_STATUSES.find((item) => item === event.target.value);
                if (!status) return;
                setForm((current) => ({ ...current, status }));
              }}
              className={`${field} normal-case tracking-normal`}
            >
              {REVIEW_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABEL[status]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="review-form-logged">
            Logged
            <input
              id="review-form-logged"
              data-bot="review-form-logged"
              type="date"
              value={form.loggedDateIso}
              onChange={(event) => setForm((current) => ({ ...current, loggedDateIso: event.target.value }))}
              className={`${field} normal-case tracking-normal`}
              required
            />
          </label>
        </div>
        {!feedbackFits || !planFits ? (
          <p className="mt-3 text-sm text-[var(--uml-gold)]" data-bot="review-amenity-hint">
            {reviewRefusalMessage('amenity')}
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="submit" data-bot="review-form-save" className={chipOn}>
            {form.id ? 'Save improvement' : 'Log improvement'}
          </button>
          <button
            type="button"
            data-bot="review-form-clear"
            className={chipIdle}
            onClick={() => {
              setForm(blankForm(deskHouse, today));
              setActiveId(null);
            }}
          >
            Clear
          </button>
          {form.id ? (
            <button type="button" data-bot="review-form-delete" className={chipIdle} onClick={() => remove(form.id)}>
              Delete
            </button>
          ) : null}
        </div>
      </form>

      <label className="mt-4 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="review-brief">
        Owner Property-Improvement Action Brief
        <textarea
          id="review-brief"
          data-bot="review-brief"
          ref={briefRef}
          readOnly
          value={brief}
          onFocus={(event) => event.currentTarget.select()}
          className={`${field} min-h-64 whitespace-pre-wrap normal-case tracking-normal`}
        />
      </label>
    </section>
  );
}

function FilterChip({ bot, pressed, label, onClick }: { bot: string; pressed: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" data-bot={bot} aria-pressed={pressed} className={pressed ? chipOn : chipIdle} onClick={onClick}>
      {label}
    </button>
  );
}

function Stat({ id, label, value }: { id: string; label: string; value: string }) {
  return (
    <div data-bot={`review-stat-${id}`} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-4 py-3">
      <p className="font-display text-2xl text-[var(--uml-ink)]">{value}</p>
      <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{label}</p>
    </div>
  );
}
