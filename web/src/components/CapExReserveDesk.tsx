/**
 * Side 1 owner desk for multi-year CapEx, furnishings, and property refresh.
 *
 * Alpine Pine and Fresh Snow both come from `--uml-*` tokens.
 * The project list starts empty. A template adds the work, not a price.
 * A partner session passes `hideLindon` and never sees Lindon projects.
 * Notes drop SSNs, account numbers, door codes, and Wi-Fi passwords.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Copy, Download, Leaf } from 'lucide-react';
import {
  CAPEX_CATEGORIES,
  CAPEX_PRIORITIES,
  CAPEX_STATUSES,
  CATEGORY_LABEL,
  HOUSE_LABEL,
  PRIORITY_LABEL,
  RESERVE_DISCLAIMER,
  STATUS_LABEL,
  TAX_BUCKETS,
  addProject,
  applyCapExTemplate,
  capexTemplates,
  deleteProject,
  emptyPlanner,
  exportCapExCsv,
  exportCapExJson,
  formatEnteredUsd,
  listProjects,
  loadPlanner,
  ownerReserveBrief,
  savePlanner,
  summarizeCapEx,
  taxBucketLabel,
  updateProject,
  visibleCapExHouses,
  type CapExCategory,
  type CapExHouseId,
  type CapExPlannerState,
  type CapExPriority,
  type CapExProject,
  type CapExRefusal,
  type CapExStatus,
  type TaxBucket,
} from '../lib/capex-planner';

export type CapExReserveDeskProps = {
  hideLindon?: boolean;
};

const DESK_CSS = `
[data-bot="capex-reserve-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="capex-reserve-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="capex-reserve-desk"] button,
[data-bot="capex-reserve-desk"] input,
[data-bot="capex-reserve-desk"] select,
[data-bot="capex-reserve-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="capex-reserve-desk"] *,
  [data-bot="capex-reserve-desk"] *::before,
  [data-bot="capex-reserve-desk"] *::after {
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
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)] outline-none';

type HouseFilter = CapExHouseId | 'all';
type StatusFilter = CapExStatus | 'all';
type PriorityFilter = CapExPriority | 'all';

type Draft = {
  id: string | null;
  templateId: string | null;
  house: CapExHouseId;
  title: string;
  category: CapExCategory;
  priority: CapExPriority;
  status: CapExStatus;
  taxBucket: TaxBucket;
  timingNote: string;
  targetQuarter: string;
  estimatedUsd: string;
  actualUsd: string;
  notes: string;
};

function blankDraft(hideLindon: boolean): Draft {
  return {
    id: null,
    templateId: null,
    house: visibleCapExHouses(hideLindon)[0] ?? 'river',
    title: '',
    category: 'exterior',
    priority: 'essential',
    status: 'planned',
    taxBucket: 'repair_or_maintenance',
    timingNote: '',
    targetQuarter: '',
    estimatedUsd: '',
    actualUsd: '',
    notes: '',
  };
}

function readInitial(hideLindon: boolean): CapExPlannerState {
  if (typeof window === 'undefined') return emptyPlanner();
  return loadPlanner(window.localStorage, { hideLindon });
}

function refusalCopy(reason: CapExRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'amenity') return 'That project does not match this house.';
  if (reason === 'money') return 'Enter a whole dollar amount, or leave the field blank.';
  if (reason === 'quarter') return 'Use a quarter like YYYY-Q1, or leave it blank.';
  if (reason === 'not_found') return 'That project is no longer on the list.';
  return 'Check the project and try again.';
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

function draftFromProject(project: CapExProject): Draft {
  return {
    id: project.id,
    templateId: project.templateId,
    house: project.house,
    title: project.title,
    category: project.category,
    priority: project.priority,
    status: project.status,
    taxBucket: project.taxBucket,
    timingNote: project.timingNote,
    targetQuarter: project.targetQuarter ?? '',
    estimatedUsd: project.estimatedUsd == null ? '' : String(project.estimatedUsd),
    actualUsd: project.actualUsd == null ? '' : String(project.actualUsd),
    notes: project.notes,
  };
}

export function CapExReserveDesk({ hideLindon = false }: CapExReserveDeskProps) {
  const [state, setState] = useState<CapExPlannerState>(() => readInitial(hideLindon));
  const [house, setHouse] = useState<HouseFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [draft, setDraft] = useState<Draft>(() => blankDraft(hideLindon));
  const [notice, setNotice] = useState('');
  const briefRef = useRef<HTMLTextAreaElement | null>(null);
  const hideRef = useRef(hideLindon);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const portfolio = useMemo(
    () => summarizeCapEx(state, { hideLindon, house: activeHouse }),
    [state, hideLindon, activeHouse],
  );
  const listFilter = useMemo(
    () => ({ hideLindon, house: activeHouse, status: statusFilter, priority: priorityFilter }),
    [hideLindon, activeHouse, statusFilter, priorityFilter],
  );
  const projects = useMemo(() => listProjects(state, listFilter), [state, listFilter]);
  const brief = useMemo(() => ownerReserveBrief(state, listFilter), [state, listFilter]);
  const templates = useMemo(() => capexTemplates({ hideLindon, house: activeHouse }), [hideLindon, activeHouse]);
  const templateHouses: CapExHouseId[] = activeHouse === 'all' ? visibleCapExHouses(hideLindon) : [activeHouse];
  const formHouses = visibleCapExHouses(hideLindon);

  useEffect(() => {
    if (hideLindon && house === 'lindon') setHouse('all');
  }, [hideLindon, house]);

  useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    setState(readInitial(hideLindon));
    setHouse('all');
    setStatusFilter('all');
    setPriorityFilter('all');
    setDraft(blankDraft(hideLindon));
    setNotice('');
  }, [hideLindon]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    savePlanner(window.localStorage, state, { hideLindon });
  }, [state, hideLindon]);

  function onTemplate(id: string) {
    const result = applyCapExTemplate(state, id, { hideLindon });
    if (!result.ok) {
      setNotice(refusalCopy(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Starter added. Amounts stay blank until you enter them.');
  }

  function onEdit(project: CapExProject) {
    setDraft(draftFromProject(project));
    setNotice('Editing this project. Leave a money field blank to keep it unpriced.');
  }

  function onDelete(id: string) {
    const result = deleteProject(state, id, { hideLindon });
    if (!result.ok) {
      setNotice(refusalCopy(result.reason));
      return;
    }
    if (draft.id === id) setDraft(blankDraft(hideLindon));
    setState(result.state);
    setNotice('Project removed.');
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = {
      house: draft.house,
      title: draft.title,
      category: draft.category,
      priority: draft.priority,
      status: draft.status,
      taxBucket: draft.taxBucket,
      timingNote: draft.timingNote,
      targetQuarter: draft.targetQuarter,
      estimatedUsd: draft.estimatedUsd,
      actualUsd: draft.actualUsd,
      notes: draft.notes,
      templateId: draft.templateId,
    };
    const result = draft.id ? updateProject(state, draft.id, input, { hideLindon }) : addProject(state, input, { hideLindon });
    if (!result.ok) {
      setNotice(refusalCopy(result.reason));
      return;
    }
    const edited = draft.id != null;
    setState(result.state);
    setDraft(blankDraft(hideLindon));
    setNotice(edited ? 'Project updated.' : 'Project added. Amounts stay blank until you enter them.');
  }

  async function copyBrief() {
    const text = briefRef.current?.value ?? brief;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setNotice('Copied the owner reserve brief.');
    } catch {
      briefRef.current?.focus();
      briefRef.current?.select();
      setNotice('Clipboard was blocked. The brief is selected in the box.');
    }
  }

  function exportCsv() {
    download('uml-capex-reserve.csv', 'text/csv;charset=utf-8', exportCapExCsv(state, listFilter));
    setNotice('Exported the reserve CSV for this view.');
  }

  function exportJson() {
    download('uml-capex-reserve.json', 'application/json', exportCapExJson(state, listFilter));
    setNotice('Exported the reserve JSON for this view.');
  }

  return (
    <section
      data-bot="capex-reserve-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-projects={portfolio.projectCount}
      data-unpriced={portfolio.unpricedCount}
      className="rounded-3xl p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="CapEx reserve desk"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner reserve</p>
          <h2 className="mt-1 flex items-center gap-2 font-display text-3xl text-[var(--uml-ink)]">
            <Leaf className="h-7 w-7 text-[var(--uml-gold)]" aria-hidden="true" />
            CapEx and refresh reserve
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">
            {hideLindon
              ? 'Multi-year capital projects, furnishings, and property refresh for the River House and the Ranch House.'
              : 'Multi-year capital projects, furnishings, and property refresh for the River House, the Ranch House, and the Lindon House.'}{' '}
            {RESERVE_DISCLAIMER}
          </p>
        </div>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4" data-bot="capex-summary" aria-label="Reserve summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="capex-project-count" data-count={portfolio.projectCount}>
          <p className="uml-num font-display text-3xl text-[var(--uml-ink)]">{portfolio.projectCount}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Projects</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="capex-planned-reserve" data-priced={portfolio.pricedCount}>
          <p className="uml-num font-display text-3xl text-[var(--uml-ink)]">{formatEnteredUsd(portfolio.plannedReserveUsd)}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Planned reserve entered</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="capex-actual-spend" data-actual={portfolio.actualCount}>
          <p className="uml-num font-display text-3xl text-[var(--uml-ink)]">
            {portfolio.actualCount === 0 ? 'Not entered' : formatEnteredUsd(portfolio.actualSpendUsd)}
          </p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Actual spend entered</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="capex-unpriced" data-count={portfolio.unpricedCount}>
          <p className="uml-num font-display text-3xl text-[var(--uml-gold)]">{portfolio.unpricedCount}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unpriced</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="capex-house-counts">
        {portfolio.houses.map((id) => `${HOUSE_LABEL[id]} ${portfolio.byHouse[id] ?? 0}`).join(' · ') || 'No houses in this view.'}
      </p>
      <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="capex-cpa">
        Tax tags are labels only. Confirm with CPA. Entered dollars are summed. Blank estimates stay Unpriced.
      </p>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Status">
        <button type="button" data-bot="capex-status-all" aria-pressed={statusFilter === 'all'} className={statusFilter === 'all' ? chipOn : chipIdle} onClick={() => setStatusFilter('all')}>
          All statuses
        </button>
        {CAPEX_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            data-bot={`capex-status-${status}`}
            data-count={portfolio.byStatus[status]}
            aria-pressed={statusFilter === status}
            className={statusFilter === status ? chipOn : chipIdle}
            onClick={() => setStatusFilter((current) => (current === status ? 'all' : status))}
          >
            {STATUS_LABEL[status]} {portfolio.byStatus[status]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Priority">
        <button type="button" data-bot="capex-priority-all" aria-pressed={priorityFilter === 'all'} className={priorityFilter === 'all' ? chipOn : chipIdle} onClick={() => setPriorityFilter('all')}>
          All priorities
        </button>
        {CAPEX_PRIORITIES.map((priority) => (
          <button
            key={priority}
            type="button"
            data-bot={`capex-priority-${priority}`}
            data-count={portfolio.byPriority[priority]}
            aria-pressed={priorityFilter === priority}
            className={priorityFilter === priority ? chipOn : chipIdle}
            onClick={() => setPriorityFilter((current) => (current === priority ? 'all' : priority))}
          >
            {PRIORITY_LABEL[priority]} {portfolio.byPriority[priority]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="House">
        <button type="button" data-bot="capex-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
          All houses
        </button>
        {visibleCapExHouses(hideLindon).map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`capex-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot="capex-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy brief
        </button>
        <button type="button" data-bot="capex-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          CSV
        </button>
        <button type="button" data-bot="capex-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          JSON
        </button>
      </div>

      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="capex-notice">
          {notice}
        </p>
      ) : null}

      <textarea
        ref={briefRef}
        readOnly
        rows={8}
        value={brief}
        aria-label="Owner reserve brief"
        data-bot="capex-brief"
        className="mt-4 max-h-64 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 text-sm leading-6 text-[var(--uml-ink)]"
      />

      <div className="mt-6" data-bot="capex-template-list">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">House starters</h3>
        <p className="mt-1 text-sm text-[var(--uml-muted)]" data-bot="capex-template-note">
          Starters add the work, not a price. {`Confirm with CPA.`}
        </p>
        {templateHouses.map((id) => {
          const rows = templates.filter((template) => template.house === id);
          if (rows.length === 0) return null;
          return (
            <div key={id} className="mt-4" data-bot={`capex-templates-${id}`}>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">{HOUSE_LABEL[id]}</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {rows.map((template) => (
                  <button
                    key={template.id}
                    type="button"
                    data-bot={`capex-template-${template.id}`}
                    data-grounds={template.grounds}
                    className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3 text-left"
                    onClick={() => onTemplate(template.id)}
                  >
                    <span className="block text-sm text-[var(--uml-ink)]">{template.title}</span>
                    <span className="mt-1 block text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                      {CATEGORY_LABEL[template.category]} · {PRIORITY_LABEL[template.priority]}
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-[var(--uml-muted)]">{template.timingNote}</span>
                    <span className="mt-1 block text-xs text-[var(--uml-gold)]">{taxBucketLabel(template.taxBucket)}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 space-y-3" data-bot="capex-project-list" data-count={projects.length}>
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Projects</h3>
        {projects.length === 0 ? (
          <p className="text-sm text-[var(--uml-muted)]" data-bot="capex-empty">
            {portfolio.projectCount === 0
              ? 'No projects yet. Add one, or start from a house template. Amounts stay blank until you enter them.'
              : 'No projects match these filters.'}
          </p>
        ) : (
          projects.map((project) => (
            <article
              key={project.id}
              data-bot="capex-project"
              data-id={project.id}
              data-house={project.house}
              data-status={project.status}
              data-priority={project.priority}
              data-priced={project.estimatedUsd == null ? 'no' : 'yes'}
              className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
            >
              <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">
                {HOUSE_LABEL[project.house]} · {CATEGORY_LABEL[project.category]}
              </p>
              <h4 className="mt-1 font-display text-2xl text-[var(--uml-ink)]">{project.title}</h4>
              <p className="mt-1 text-sm text-[var(--uml-ink)]">
                {STATUS_LABEL[project.status]} · {PRIORITY_LABEL[project.priority]}
              </p>
              <p className="mt-1 text-sm text-[var(--uml-gold)]">{taxBucketLabel(project.taxBucket)}</p>
              {project.timingNote ? <p className="mt-2 text-sm text-[var(--uml-muted)]">{project.timingNote}</p> : null}
              <p className="mt-2 text-sm text-[var(--uml-ink)]">Quarter {project.targetQuarter ?? 'not set'}</p>
              <p className="text-sm text-[var(--uml-ink)]">Estimate {formatEnteredUsd(project.estimatedUsd)}</p>
              <p className="text-sm text-[var(--uml-ink)]">
                Actual {project.actualUsd == null ? 'Not entered' : formatEnteredUsd(project.actualUsd)}
              </p>
              {project.notes ? <p className="mt-2 text-sm text-[var(--uml-muted)]">{project.notes}</p> : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" data-bot={`capex-edit-${project.id}`} className={chipIdle} onClick={() => onEdit(project)}>
                  Edit
                </button>
                <button type="button" data-bot={`capex-delete-${project.id}`} className={chipIdle} onClick={() => onDelete(project.id)}>
                  Remove
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      <form data-bot="capex-form" className="mt-6 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4" onSubmit={onSubmit}>
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">{draft.id ? 'Edit project' : 'Add a project'}</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="capex-house">
            House
            <select id="capex-house" data-bot="capex-field-house" value={draft.house} className={field} onChange={(event) => setDraft({ ...draft, house: event.target.value as CapExHouseId })}>
              {formHouses.map((id) => (
                <option key={id} value={id}>
                  {HOUSE_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="capex-title">
            Title
            <input id="capex-title" data-bot="capex-field-title" value={draft.title} maxLength={80} autoComplete="off" className={field} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="capex-category">
            Category
            <select id="capex-category" data-bot="capex-field-category" value={draft.category} className={field} onChange={(event) => setDraft({ ...draft, category: event.target.value as CapExCategory })}>
              {CAPEX_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY_LABEL[category]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="capex-priority">
            Priority
            <select id="capex-priority" data-bot="capex-field-priority" value={draft.priority} className={field} onChange={(event) => setDraft({ ...draft, priority: event.target.value as CapExPriority })}>
              {CAPEX_PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {PRIORITY_LABEL[priority]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="capex-status">
            Status
            <select id="capex-status" data-bot="capex-field-status" value={draft.status} className={field} onChange={(event) => setDraft({ ...draft, status: event.target.value as CapExStatus })}>
              {CAPEX_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABEL[status]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="capex-tax">
            Tax tag
            <select id="capex-tax" data-bot="capex-field-tax" value={draft.taxBucket} className={field} onChange={(event) => setDraft({ ...draft, taxBucket: event.target.value as TaxBucket })}>
              {TAX_BUCKETS.map((bucket) => (
                <option key={bucket} value={bucket}>
                  {taxBucketLabel(bucket)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="capex-quarter">
            Target quarter
            <input id="capex-quarter" data-bot="capex-field-quarter" value={draft.targetQuarter} placeholder="YYYY-Q1" autoComplete="off" className={field} onChange={(event) => setDraft({ ...draft, targetQuarter: event.target.value })} />
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="capex-timing">
            Seasonal timing
            <input id="capex-timing" data-bot="capex-field-timing" value={draft.timingNote} maxLength={240} autoComplete="off" className={field} onChange={(event) => setDraft({ ...draft, timingNote: event.target.value })} />
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="capex-estimate">
            Estimate, whole dollars
            <input id="capex-estimate" data-bot="capex-field-estimate" value={draft.estimatedUsd} inputMode="numeric" placeholder="Leave blank until you have a figure" autoComplete="off" className={field} onChange={(event) => setDraft({ ...draft, estimatedUsd: event.target.value })} />
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="capex-actual">
            Actual, whole dollars
            <input id="capex-actual" data-bot="capex-field-actual" value={draft.actualUsd} inputMode="numeric" placeholder="Leave blank until you have a figure" autoComplete="off" className={field} onChange={(event) => setDraft({ ...draft, actualUsd: event.target.value })} />
          </label>
        </div>
        <label className="mt-3 block text-xs text-[var(--uml-muted)]" htmlFor="capex-notes">
          Notes
          <textarea id="capex-notes" data-bot="capex-field-notes" value={draft.notes} rows={3} maxLength={400} autoComplete="off" className={field} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="submit" data-bot="capex-save" className={chipOn}>
            {draft.id ? 'Save project' : 'Add project'}
          </button>
          {draft.id ? (
            <button type="button" data-bot="capex-cancel" className={chipIdle} onClick={() => { setDraft(blankDraft(hideLindon)); setNotice('Edit cleared.'); }}>
              Cancel
            </button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
