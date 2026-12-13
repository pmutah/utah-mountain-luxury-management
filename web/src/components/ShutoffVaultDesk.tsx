/**
 * Side 1 owner desk for physical utility shutoffs, breaker panels, septic, and mechanical gear.
 *
 * Alpine Pine and Fresh Snow both come from `--uml-*` tokens.
 * Starter spots stay blank until the owner records the exact place.
 * A read-only session passes `hideLindon` and never sees the Lindon House.
 */
import * as React from 'react';
import { Copy, Download, MapPin } from 'lucide-react';
import {
  CATEGORY_LABEL,
  HOUSE_LABEL,
  HOUSE_SHORT,
  LABEL_LIMIT,
  LOCATION_LIMIT,
  SHUTOFF_CATEGORIES,
  STATUS_LABEL,
  TOOL_LIMIT,
  VERIFY_WINDOW_DAYS,
  addCustomShutoff,
  applyHouseStarters,
  buildShutoffEmergencyCard,
  categoriesForHouse,
  deleteCustomShutoff,
  emptyShutoffVault,
  exportShutoffsCsv,
  houseShutoffBoundary,
  listShutoffs,
  loadShutoffVault,
  markShutoffVerified,
  resolveShutoffToday,
  saveShutoffVault,
  shutoffDeskLead,
  shutoffRefusalMessage,
  starterGap,
  summarizeShutoffs,
  updateShutoffPoint,
  visibleShutoffHouses,
  type CustomShutoffInput,
  type ListedShutoff,
  type ShutoffCategory,
  type ShutoffHouseId,
  type ShutoffPatch,
  type ShutoffStatus,
  type ShutoffVault,
} from '../lib/shutoff-vault';

export type ShutoffVaultDeskProps = {
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="shutoff-vault-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="shutoff-vault-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="shutoff-vault-desk"] button,
[data-bot="shutoff-vault-desk"] input,
[data-bot="shutoff-vault-desk"] select,
[data-bot="shutoff-vault-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="shutoff-vault-desk"] *,
  [data-bot="shutoff-vault-desk"] *::before,
  [data-bot="shutoff-vault-desk"] *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

const CHART_W = 640;
const CHART_H = 220;
const PAD_X = 28;
const PAD_TOP = 28;
const PAD_BOTTOM = 36;

const chipIdle =
  'rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn =
  'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-surface-2)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-ink)]';
const field =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-2 text-sm text-[var(--uml-ink)]';

type HouseFilter = ShutoffHouseId | 'all';
type CategoryFilter = ShutoffCategory | 'all';
type StatusFilter = ShutoffStatus | 'all';

type Draft = {
  house: ShutoffHouseId;
  category: ShutoffCategory;
  label: string;
  locationNote: string;
  toolNeeded: string;
};

function blankDraft(hideLindon: boolean): Draft {
  const house = visibleShutoffHouses(hideLindon)[0] ?? 'river';
  return {
    house,
    category: categoriesForHouse(house)[0] ?? 'water',
    label: '',
    locationNote: '',
    toolNeeded: '',
  };
}

function readInitial(hideLindon: boolean): ShutoffVault {
  if (typeof window === 'undefined') return emptyShutoffVault();
  try {
    return loadShutoffVault(window.localStorage, { hideLindon });
  } catch {
    return emptyShutoffVault();
  }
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

function statusTone(status: ShutoffStatus): string {
  if (status === 'verified') return 'var(--uml-glacier)';
  if (status === 'needs_verification') return 'var(--uml-gold)';
  return 'var(--uml-muted)';
}

function PointCard({
  point,
  onCommit,
  onVerify,
  onDelete,
}: {
  point: ListedShutoff;
  onCommit: (id: string, patch: ShutoffPatch) => boolean;
  onVerify: (id: string, patch: ShutoffPatch) => void;
  onDelete: (id: string) => void;
}) {
  const [location, setLocation] = React.useState(point.locationNote);
  const [tool, setTool] = React.useState(point.toolNeeded);
  const tone = statusTone(point.status);

  React.useEffect(() => {
    setLocation(point.locationNote);
    setTool(point.toolNeeded);
  }, [point.locationNote, point.toolNeeded]);

  function textPatch(extra?: ShutoffPatch): ShutoffPatch {
    return { locationNote: location, toolNeeded: tool, ...extra };
  }

  return (
    <article
      data-bot="shutoff-point"
      data-id={point.id}
      data-house={point.house}
      data-category={point.category}
      data-status={point.status}
      data-starter={point.starterId ?? ''}
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4"
      style={{ borderLeft: `3px solid ${tone}` }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
            {point.houseLabel} · {point.categoryLabel}
            {point.starterId ? ' · Starter' : ' · Custom'}
          </p>
          <h3 className="font-display mt-1 text-2xl text-[var(--uml-ink)]">{point.label}</h3>
        </div>
        <p className="text-xs uppercase tracking-[0.16em]" style={{ color: tone }} data-bot="shutoff-status">
          {point.statusLabel}
        </p>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Physical location
          <input
            data-bot="shutoff-location"
            value={location}
            maxLength={LOCATION_LIMIT}
            autoComplete="off"
            placeholder="Where it is on the property"
            onChange={(event) => setLocation(event.target.value)}
            onBlur={() => onCommit(point.id, textPatch())}
            className={field}
          />
        </label>
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Tool needed
          <input
            data-bot="shutoff-tool"
            value={tool}
            maxLength={TOOL_LIMIT}
            autoComplete="off"
            placeholder="What you need to reach or turn it"
            onChange={(event) => setTool(event.target.value)}
            onBlur={() => onCommit(point.id, textPatch())}
            className={field}
          />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-[var(--uml-ink)]">
        <label className="inline-flex items-center gap-2">
          <input
            data-bot="shutoff-tag"
            type="checkbox"
            checked={point.labelTagInstalled}
            onChange={(event) => onCommit(point.id, textPatch({ labelTagInstalled: event.target.checked }))}
          />
          Physical tag attached
        </label>
        <label className="inline-flex items-center gap-2">
          <input
            data-bot="shutoff-photo"
            type="checkbox"
            checked={point.photoLogged}
            onChange={(event) => onCommit(point.id, textPatch({ photoLogged: event.target.checked }))}
          />
          Photo on file
        </label>
        {point.lastVerifiedIso ? (
          <span className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Last checked {point.lastVerifiedIso}
          </span>
        ) : null}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot="shutoff-verify"
          onClick={() => onVerify(point.id, textPatch())}
          className={chipOn}
        >
          Verify today
        </button>
        {point.starterId ? null : (
          <button type="button" data-bot="shutoff-delete" onClick={() => onDelete(point.id)} className={chipIdle}>
            Delete custom point
          </button>
        )}
      </div>
    </article>
  );
}

export function ShutoffVaultDesk({ hideLindon = false, todayIso }: ShutoffVaultDeskProps) {
  const today = React.useMemo(() => resolveShutoffToday(todayIso), [todayIso]);
  const [vault, setVault] = React.useState<ShutoffVault>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [status, setStatus] = React.useState<StatusFilter>('all');
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon));
  const [notice, setNotice] = React.useState('');
  const cardRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);

  const houses = visibleShutoffHouses(hideLindon);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const allowedCategories = activeHouse === 'all' ? [...SHUTOFF_CATEGORIES] : categoriesForHouse(activeHouse);
  const activeCategory: CategoryFilter =
    category !== 'all' && !allowedCategories.includes(category) ? 'all' : category;

  const summary = React.useMemo(
    () => summarizeShutoffs(vault, { hideLindon, todayIso: today }),
    [vault, hideLindon, today],
  );
  const readiness = summary.byHouse;
  const points = React.useMemo(
    () =>
      listShutoffs(vault, {
        hideLindon,
        todayIso: today,
        house: activeHouse,
        category: activeCategory,
        status,
      }),
    [vault, hideLindon, today, activeHouse, activeCategory, status],
  );
  const card = React.useMemo(
    () => buildShutoffEmergencyCard(vault, { hideLindon, todayIso: today, house: activeHouse }),
    [vault, hideLindon, today, activeHouse],
  );
  const gap = React.useMemo(
    () => starterGap(vault, { hideLindon, house: activeHouse === 'all' ? 'all' : activeHouse }),
    [vault, hideLindon, activeHouse],
  );
  const formCategories = categoriesForHouse(draft.house);

  React.useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    skipSave.current = true;
    setVault(readInitial(hideLindon));
    setHouse('all');
    setCategory('all');
    setStatus('all');
    setDraft(blankDraft(hideLindon));
    setNotice('');
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveShutoffVault(window.localStorage, vault, { hideLindon });
  }, [vault, hideLindon]);

  function onLoadStarters() {
    const result = applyHouseStarters(vault, {
      hideLindon,
      todayIso: today,
      house: activeHouse === 'all' ? 'all' : activeHouse,
    });
    if (!result.ok) {
      setNotice(shutoffRefusalMessage(result.reason));
      return;
    }
    setVault(result.vault);
    setNotice(result.added === 0 ? 'Those shutoffs are already on the map.' : `Added ${result.added} blank starter spots.`);
  }

  function onCommit(id: string, patch: ShutoffPatch): boolean {
    const result = updateShutoffPoint(vault, id, patch, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(shutoffRefusalMessage(result.reason));
      return false;
    }
    setVault(result.vault);
    setNotice('Saved the physical spot.');
    return true;
  }

  function onVerify(id: string, patch: ShutoffPatch) {
    const saved = updateShutoffPoint(vault, id, patch, { hideLindon, todayIso: today });
    if (!saved.ok) {
      setNotice(shutoffRefusalMessage(saved.reason));
      return;
    }
    const marked = markShutoffVerified(saved.vault, id, { hideLindon, todayIso: today });
    if (!marked.ok) {
      setVault(saved.vault);
      setNotice(shutoffRefusalMessage(marked.reason));
      return;
    }
    setVault(marked.vault);
    setNotice('Marked verified today.');
  }

  function onDelete(id: string) {
    const result = deleteCustomShutoff(vault, id, { hideLindon });
    if (!result.ok) {
      setNotice(shutoffRefusalMessage(result.reason));
      return;
    }
    setVault(result.vault);
    setNotice('Removed the custom shutoff.');
  }

  function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input: CustomShutoffInput = {
      house: draft.house,
      category: draft.category,
      label: draft.label,
      locationNote: draft.locationNote,
      toolNeeded: draft.toolNeeded,
    };
    const result = addCustomShutoff(vault, input, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(shutoffRefusalMessage(result.reason));
      return;
    }
    setVault(result.vault);
    setDraft((current) => ({ ...current, label: '', locationNote: '', toolNeeded: '' }));
    setNotice('Added the custom shutoff.');
  }

  async function onCopy() {
    const node = cardRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(card);
      setNotice('Copied the emergency shutoff card.');
    } catch {
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The card is selected in the box.');
    }
  }

  function onCsv() {
    const body = exportShutoffsCsv(vault, {
      hideLindon,
      todayIso: today,
      house: activeHouse,
      category: activeCategory,
      status,
    });
    download(`uml-shutoff-vault-${today}.csv`, 'text/csv;charset=utf-8', body);
    setNotice('Downloaded the shutoff CSV for this view.');
  }

  const plotW = CHART_W - PAD_X * 2;
  const plotH = CHART_H - PAD_TOP - PAD_BOTTOM;
  const groupW = plotW / Math.max(readiness.length, 1);
  const barW = Math.min(56, groupW * 0.42);
  const baseline = PAD_TOP + plotH;

  return (
    <section
      data-bot="shutoff-vault-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-houses={houses.join(',')}
      data-empty={summary.total === 0 ? 'yes' : 'no'}
      className="rounded-3xl p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Owner physical utility shutoff map"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner operations</p>
          <h2 className="font-display mt-1 flex items-center gap-2 text-3xl text-[var(--uml-ink)]">
            <MapPin aria-hidden="true" className="h-7 w-7 text-[var(--uml-gold)]" />
            Shutoff and mechanical map
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{shutoffDeskLead(hideLindon)}</p>
        </div>
        <button type="button" data-bot="shutoff-load-starters" onClick={onLoadStarters} className={chipOn}>
          Load starter shutoffs
        </button>
      </header>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {houses.map((id) => (
          <p key={id} data-bot="shutoff-boundary" data-house={id} className="text-sm leading-6 text-[var(--uml-muted)]">
            {houseShutoffBoundary(id)}
          </p>
        ))}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-4" data-bot="shutoff-kpis">
        <Kpi label="Visible points" value={String(summary.total)} detail="On this desk" />
        <Kpi label="Mapped" value={String(summary.mapped)} detail="Location recorded" />
        <Kpi label="Verified" value={String(summary.verified)} detail={`Within ${VERIFY_WINDOW_DAYS} days`} />
        <Kpi label="Alerts" value={String(summary.alerts)} detail="Unmapped or stale" />
      </div>

      <div className="mt-6 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h3 className="font-display text-xl text-[var(--uml-ink)]">House readiness</h3>
          <p className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            <span className="mr-3 inline-block h-2 w-2 rounded-full" style={{ background: 'var(--uml-gold)' }} />
            Verified
            <span className="mx-3 inline-block h-2 w-2 rounded-full" style={{ background: 'var(--uml-glacier)' }} />
            Remaining
          </p>
        </div>
        <svg
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          className="mt-3 w-full"
          role="img"
          data-bot="shutoff-readiness-chart"
          aria-label="House shutoff readiness"
        >
          <title>House shutoff readiness</title>
          <line x1={PAD_X} y1={baseline} x2={CHART_W - PAD_X} y2={baseline} stroke="var(--uml-line)" />
          {readiness.map((row, index) => {
            const pct = row.readinessPct ?? 0;
            const goldH = (pct / 100) * plotH;
            const x = PAD_X + index * groupW + (groupW - barW) / 2;
            const label = row.readinessPct == null ? '—' : `${row.readinessPct}%`;
            return (
              <g
                key={row.house}
                data-bot="shutoff-readiness-bar"
                data-house={row.house}
                data-readiness={row.readinessPct == null ? 'none' : String(row.readinessPct)}
              >
                <rect x={x} y={PAD_TOP} width={barW} height={plotH} rx={6} fill="var(--uml-glacier)" opacity={0.35} />
                <rect x={x} y={baseline - goldH} width={barW} height={goldH} rx={6} fill="var(--uml-gold)" />
                <text x={x + barW / 2} y={PAD_TOP - 8} textAnchor="middle" fontSize="12" fill="var(--uml-ink)">
                  {label}
                </text>
                <text x={x + barW / 2} y={CHART_H - 12} textAnchor="middle" fontSize="12" fill="var(--uml-muted)">
                  {HOUSE_SHORT[row.house]}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-6 flex flex-col gap-4">
        <FilterRow label="House">
          <FilterChip on={activeHouse === 'all'} onClick={() => setHouse('all')} bot="shutoff-house" house="all">
            All
          </FilterChip>
          {houses.map((id) => (
            <FilterChip
              key={id}
              on={activeHouse === id}
              onClick={() => setHouse(id)}
              bot="shutoff-house"
              house={id}
            >
              {HOUSE_LABEL[id]}
            </FilterChip>
          ))}
        </FilterRow>
        <FilterRow label="Category">
          <FilterChip on={activeCategory === 'all'} onClick={() => setCategory('all')} bot="shutoff-category" category="all">
            All
          </FilterChip>
          {allowedCategories.map((id) => (
            <FilterChip
              key={id}
              on={activeCategory === id}
              onClick={() => setCategory(id)}
              bot="shutoff-category"
              category={id}
            >
              {CATEGORY_LABEL[id]}
            </FilterChip>
          ))}
        </FilterRow>
        <FilterRow label="Readiness">
          {(['all', 'unmapped', 'needs_verification', 'verified'] as const).map((id) => (
            <FilterChip key={id} on={status === id} onClick={() => setStatus(id)} bot="shutoff-readiness" status={id}>
              {id === 'all' ? 'All' : STATUS_LABEL[id]}
            </FilterChip>
          ))}
        </FilterRow>
      </div>

      {gap.length > 0 ? (
        <div className="mt-6" data-bot="shutoff-starter-preview">
          <h3 className="font-display text-xl text-[var(--uml-ink)]">Starter pack still blank</h3>
          <p className="mt-1 text-sm text-[var(--uml-muted)]">Names only. The physical spot is recorded when you type it.</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {gap.map((starter) => (
              <li
                key={starter.id}
                data-bot="shutoff-starter"
                data-house={starter.house}
                data-category={starter.category}
                data-id={starter.id}
                className="rounded-xl border border-[var(--uml-line)] px-3 py-2 text-sm text-[var(--uml-ink)]"
              >
                <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                  {HOUSE_SHORT[starter.house]} · {CATEGORY_LABEL[starter.category]}
                </span>
                <span className="mt-1 block">{starter.label}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <form data-bot="shutoff-custom-form" onSubmit={onCreate} className="mt-6 rounded-2xl border border-[var(--uml-line)] p-4">
        <h3 className="font-display text-xl text-[var(--uml-ink)]">Custom shutoff</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            House
            <select
              data-bot="shutoff-draft-house"
              value={draft.house}
              onChange={(event) => {
                const next = event.target.value as ShutoffHouseId;
                const nextCategories = categoriesForHouse(next);
                setDraft((current) => ({
                  ...current,
                  house: next,
                  category: nextCategories.includes(current.category) ? current.category : nextCategories[0] ?? 'water',
                }));
              }}
              className={field}
            >
              {houses.map((id) => (
                <option key={id} value={id}>
                  {HOUSE_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Category
            <select
              data-bot="shutoff-draft-category"
              value={formCategories.includes(draft.category) ? draft.category : formCategories[0]}
              onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value as ShutoffCategory }))}
              className={field}
            >
              {formCategories.map((id) => (
                <option key={id} value={id}>
                  {CATEGORY_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
            Name
            <input
              data-bot="shutoff-draft-label"
              value={draft.label}
              maxLength={LABEL_LIMIT}
              autoComplete="off"
              onChange={(event) => setDraft((current) => ({ ...current, label: event.target.value }))}
              className={field}
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Physical location
            <input
              data-bot="shutoff-draft-location"
              value={draft.locationNote}
              maxLength={LOCATION_LIMIT}
              autoComplete="off"
              placeholder="Where it is on the property"
              onChange={(event) => setDraft((current) => ({ ...current, locationNote: event.target.value }))}
              className={field}
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Tool needed
            <input
              data-bot="shutoff-draft-tool"
              value={draft.toolNeeded}
              maxLength={TOOL_LIMIT}
              autoComplete="off"
              onChange={(event) => setDraft((current) => ({ ...current, toolNeeded: event.target.value }))}
              className={field}
            />
          </label>
        </div>
        <button type="submit" data-bot="shutoff-custom-save" className={`${chipOn} mt-4`}>
          Add shutoff
        </button>
      </form>

      <div className="mt-6 flex flex-col gap-3">
        <h3 className="font-display text-xl text-[var(--uml-ink)]">Showing {points.length}</h3>
        {points.length === 0 ? (
          <p className="text-sm text-[var(--uml-muted)]">No shutoff points on this view. Load the starter pack, then record each physical spot.</p>
        ) : (
          points.map((point) => (
            <PointCard key={point.id} point={point} onCommit={onCommit} onVerify={onVerify} onDelete={onDelete} />
          ))
        )}
      </div>

      <div className="mt-6 rounded-2xl border border-[var(--uml-line)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-xl text-[var(--uml-ink)]">Emergency shutoff card</h3>
          <div className="flex flex-wrap gap-2">
            <button type="button" data-bot="shutoff-copy-card" onClick={() => void onCopy()} className={chipOn}>
              <Copy aria-hidden="true" className="mr-1 inline h-3.5 w-3.5" />
              Copy card
            </button>
            <button type="button" data-bot="shutoff-download-csv" onClick={onCsv} className={chipIdle}>
              <Download aria-hidden="true" className="mr-1 inline h-3.5 w-3.5" />
              Download CSV
            </button>
          </div>
        </div>
        <textarea
          ref={cardRef}
          readOnly
          value={card}
          spellCheck={false}
          data-bot="shutoff-emergency-card"
          aria-label="Emergency shutoff card"
          onFocus={(event) => event.currentTarget.select()}
          className={`${field} mt-3 min-h-64 font-mono text-xs leading-5`}
        />
      </div>

      {notice ? (
        <p data-bot="shutoff-notice" role="status" aria-live="polite" className="mt-4 text-sm text-[var(--uml-ink)]">
          {notice}
        </p>
      ) : null}
    </section>
  );
}

function Kpi({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <article className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4" data-bot="shutoff-kpi">
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{label}</p>
      <p className="mt-2 text-2xl text-[var(--uml-ink)]">{value}</p>
      <p className="mt-1 text-xs text-[var(--uml-muted)]">{detail}</p>
    </article>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function FilterChip({
  on,
  onClick,
  children,
  bot,
  house,
  category,
  status,
}: {
  on: boolean;
  onClick: () => void;
  children: string;
  bot: string;
  house?: string;
  category?: string;
  status?: string;
}) {
  return (
    <button
      type="button"
      data-bot={bot}
      data-house={house}
      data-category={category}
      data-status={status}
      data-on={on ? 'yes' : 'no'}
      aria-pressed={on}
      onClick={onClick}
      className={on ? chipOn : chipIdle}
    >
      {children}
    </button>
  );
}
