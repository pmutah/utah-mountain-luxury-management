import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Copy, Plus } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  CHECKLIST_CATEGORY_OPTIONS,
  CHECKLIST_HOUSE_OPTIONS,
  CHECKLIST_SEASON_OPTIONS,
  addChecklistItem,
  checklistCounts,
  checklistShareUrl,
  claimItem,
  decodeChecklistHash,
  encodeChecklistHash,
  formatGroupSummary,
  isChecklistHash,
  removeChecklistItem,
  sanitizeChecklistText,
  setChecklistCategory,
  toggleClaimed,
  togglePacked,
  visibleItems,
  withChecklistScope,
  buildChecklist,
  type ChecklistCategory,
  type ChecklistFilterId,
  type ChecklistHouse,
  type ChecklistItem,
  type ChecklistSeason,
  type ChecklistState,
} from '../lib/group-checklist';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const STUDIO_CSS = `
[data-bot="group-checklist-studio"] {
  color: var(--uml-ink);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
html[data-theme="snow"] [data-bot="group-checklist-studio"] {
  background:
    linear-gradient(180deg, var(--uml-bg-glow), transparent 168px),
    var(--uml-card);
}
:root:not([data-theme="snow"]) [data-bot="group-checklist-studio"] {
  background:
    linear-gradient(180deg, var(--uml-bg-glow), transparent 168px),
    var(--uml-card);
}
[data-bot="group-checklist-studio"] button:focus-visible,
[data-bot="group-checklist-studio"] input:focus-visible,
[data-bot="group-checklist-studio"] select:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
[data-bot="group-checklist-studio"] .group-check-row {
  background: var(--uml-surface-2);
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="group-checklist-studio"] button,
  [data-bot="group-checklist-studio"] .group-check-row {
    transition: none !important;
    animation: none !important;
  }
}
@media print {
  [data-bot="group-checklist-studio"] .group-check-controls {
    display: none !important;
  }
  [data-bot="group-checklist-studio"] {
    box-shadow: none !important;
    background: white !important;
    color: black !important;
  }
}
`;

type BringCategory = Exclude<ChecklistCategory, 'already-at-house'>;

function readInitial(house: ChecklistHouse, season: ChecklistSeason): ChecklistState {
  if (typeof window !== 'undefined' && isChecklistHash(window.location.hash)) {
    return decodeChecklistHash(window.location.hash);
  }
  return buildChecklist({ house, season });
}

function Chip({
  active,
  bot,
  onClick,
  children,
}: {
  active: boolean;
  bot: string;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      data-bot={bot}
      onClick={onClick}
      className="rounded-full border px-3 py-1.5 text-xs tracking-wide"
      style={
        active
          ? { background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)', borderColor: 'var(--uml-gold)' }
          : { background: 'transparent', color: 'var(--uml-muted)', borderColor: 'var(--uml-line)' }
      }
    >
      {children}
    </button>
  );
}

function ItemRow({
  item,
  household,
  onClaim,
  onPack,
  onRemove,
}: {
  item: ChecklistItem;
  household: string;
  onClaim: (item: ChecklistItem) => void;
  onPack: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const waiting = item.category === 'already-at-house';
  const mine = item.claimed && item.claimedBy === household;
  const packLabel = waiting ? (item.packed ? 'Noted' : 'Note it') : item.packed ? 'Packed' : 'Pack';
  return (
    <li className="group-check-row rounded-2xl border px-3 py-3" style={{ borderColor: 'var(--uml-line)' }} data-bot={`group-checklist-item-${item.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm" style={{ color: 'var(--uml-ink)' }}>
            {item.label}
          </p>
          {item.note ? (
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--uml-muted)' }}>
              {item.note}
            </p>
          ) : null}
          <p className="mt-2 text-xs" style={{ color: item.claimed ? 'var(--uml-gold)' : 'var(--uml-muted)' }}>
            {item.claimed && item.claimedBy ? item.claimedBy : 'Open'}
            {item.packed ? ' · packed' : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={item.packed}
            data-bot={`group-checklist-packed-${item.id}`}
            onClick={() => onPack(item.id)}
            className="rounded-full border px-3 py-1.5 text-xs"
            style={{ borderColor: 'var(--uml-line)', color: 'var(--uml-ink)', background: 'transparent' }}
          >
            {packLabel}
          </button>
          <button
            type="button"
            data-bot={`group-checklist-claim-${item.id}`}
            onClick={() => onClaim(item)}
            className="rounded-full px-3 py-1.5 text-xs font-semibold"
            style={{ background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)' }}
          >
            {mine ? 'Release' : 'Claim'}
          </button>
          {item.custom ? (
            <button
              type="button"
              data-bot={`group-checklist-remove-${item.id}`}
              onClick={() => onRemove(item.id)}
              className="rounded-full border px-3 py-1.5 text-xs"
              style={{ borderColor: 'var(--uml-line)', color: 'var(--uml-muted)', background: 'transparent' }}
            >
              Remove
            </button>
          ) : null}
        </div>
      </div>
    </li>
  );
}

export function GroupChecklistStudio({
  house = 'together',
  initialSeason = 'winter',
}: {
  house?: HouseId | 'together';
  initialSeason?: ChecklistSeason;
}) {
  const [state, setState] = useState<ChecklistState>(() => readInitial(house, initialSeason));
  const [household, setHousehold] = useState('');
  const [draft, setDraft] = useState('');
  const [draftCategory, setDraftCategory] = useState<BringCategory>('groceries');
  const [claimError, setClaimError] = useState('');
  const [addError, setAddError] = useState('');
  const [copied, setCopied] = useState<'link' | 'text' | ''>('');

  const summary = useMemo(() => formatGroupSummary(state), [state]);
  const counts = useMemo(() => checklistCounts(state), [state]);
  const waiting = useMemo(() => state.items.filter((item) => item.category === 'already-at-house'), [state.items]);
  const list = useMemo(() => visibleItems(state).filter((item) => item.category !== 'already-at-house'), [state]);
  const share =
    typeof window === 'undefined' ? checklistShareUrl(state) : checklistShareUrl(state, window.location.href);
  const cleanHousehold = sanitizeChecklistText(household, 32);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const current = window.location.hash;
    if (current && !isChecklistHash(current)) return;
    const next = `#${encodeChecklistHash(state)}`;
    if (current === next) return;
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${next}`);
  }, [state]);

  function onClaim(item: ChecklistItem) {
    if (item.claimed && item.claimedBy === cleanHousehold) {
      setClaimError('');
      setState((current) => toggleClaimed(current, item.id));
      return;
    }
    if (!cleanHousehold) {
      setClaimError('Add a household name first.');
      return;
    }
    setClaimError('');
    setState((current) => claimItem(current, item.id, cleanHousehold));
  }

  function onAdd(event: FormEvent) {
    event.preventDefault();
    const label = draft.trim();
    if (!label) {
      setAddError('Add an item name.');
      return;
    }
    const next = addChecklistItem(state, { label, category: draftCategory, household: cleanHousehold });
    if (next === state) {
      setAddError('Use a plain item name. The house list already covers what is waiting there.');
      return;
    }
    setAddError('');
    setDraft('');
    setState(next);
  }

  async function copyValue(value: string, kind: 'link' | 'text') {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      window.setTimeout(() => setCopied(''), 1600);
    } catch {
      setCopied('');
    }
  }

  return (
    <section data-bot="group-checklist-studio" className="rounded-3xl p-5 sm:p-6">
      <style>{STUDIO_CSS}</style>
      <p className="uml-kicker">Family checklist</p>
      <h2 className="mt-1 font-display text-3xl">Split the groceries, the gear, and the cars</h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed" style={{ color: 'var(--uml-muted)' }}>
        What is already at the house comes from the published amenities. Each household claims the rest. The link
        carries the list. Nothing is saved on a server.
      </p>

      <div className="group-check-controls mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
        {CHECKLIST_HOUSE_OPTIONS.map((option) => (
          <Chip
            key={option.id}
            active={state.house === option.id}
            bot={`group-checklist-house-${option.id}`}
            onClick={() => setState((current) => withChecklistScope(current, option.id, current.season))}
          >
            {option.label}
          </Chip>
        ))}
      </div>
      <div className="group-check-controls mt-3 flex flex-wrap gap-2" role="group" aria-label="Season">
        {CHECKLIST_SEASON_OPTIONS.map((option) => (
          <Chip
            key={option.id}
            active={state.season === option.id}
            bot={`group-checklist-season-${option.id}`}
            onClick={() => setState((current) => withChecklistScope(current, current.house, option.id))}
          >
            {option.label}
          </Chip>
        ))}
      </div>

      <label className="group-check-controls mt-5 block max-w-sm text-sm">
        <span>Household name</span>
        <input
          data-bot="group-checklist-household"
          value={household}
          onChange={(event) => {
            setHousehold(event.target.value);
            setClaimError('');
          }}
          placeholder="Pierce"
          className="mt-1 w-full rounded-2xl border px-3 py-2 text-sm outline-none"
          style={{ background: 'var(--uml-surface-input)', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' }}
        />
      </label>
      {claimError ? (
        <p className="mt-2 text-xs" data-bot="group-checklist-claim-error" style={{ color: 'var(--uml-danger)' }}>
          {claimError}
        </p>
      ) : null}

      <aside
        data-bot="group-checklist-waiting"
        className="mt-6 rounded-3xl border p-4 sm:p-5"
        style={{ borderColor: 'var(--uml-gold)', background: 'var(--uml-bg)' }}
      >
        <p className="uml-kicker" style={{ color: 'var(--uml-gold)' }}>
          Already waiting at the house
        </p>
        <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--uml-muted)' }}>
          These lines are published amenities. Claim one only to say your household has seen it.
        </p>
        <ul className="mt-4 space-y-2">
          {waiting.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              household={cleanHousehold}
              onClaim={onClaim}
              onPack={(id) => setState((current) => togglePacked(current, id))}
              onRemove={(id) => setState((current) => removeChecklistItem(current, id))}
            />
          ))}
        </ul>
      </aside>

      <div className="group-check-controls mt-6 flex flex-wrap gap-2" role="group" aria-label="Category">
        {CHECKLIST_CATEGORY_OPTIONS.map((option) => (
          <Chip
            key={option.id}
            active={state.category === option.id}
            bot={`group-checklist-category-${option.id}`}
            onClick={() => setState((current) => setChecklistCategory(current, option.id as ChecklistFilterId))}
          >
            {option.label}
          </Chip>
        ))}
      </div>
      <p className="mt-3 text-xs" style={{ color: 'var(--uml-muted)' }}>
        <span className="uml-num">{counts.open}</span> open
        <span aria-hidden="true"> · </span>
        <span className="uml-num">{counts.claimed}</span> claimed
        <span aria-hidden="true"> · </span>
        <span className="uml-num">{counts.packed}</span> packed
      </p>

      {list.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {list.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              household={cleanHousehold}
              onClaim={onClaim}
              onPack={(id) => setState((current) => togglePacked(current, id))}
              onRemove={(id) => setState((current) => removeChecklistItem(current, id))}
            />
          ))}
        </ul>
      ) : state.category === 'already-at-house' ? null : (
        <p className="mt-4 text-sm" style={{ color: 'var(--uml-muted)' }}>
          Nothing in this group for the season.
        </p>
      )}

      <form onSubmit={onAdd} className="group-check-controls mt-6 grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
        <label className="block text-sm">
          <span>Add an item</span>
          <input
            data-bot="group-checklist-add-label"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setAddError('');
            }}
            className="mt-1 w-full rounded-2xl border px-3 py-2 text-sm outline-none"
            style={{ background: 'var(--uml-surface-input)', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' }}
          />
        </label>
        <label className="block text-sm">
          <span>Group</span>
          <select
            data-bot="group-checklist-add-category"
            value={draftCategory}
            onChange={(event) => {
              const value = event.target.value;
              if (value === 'groceries' || value === 'mountain-gear' || value === 'carpool') setDraftCategory(value);
            }}
            className="mt-1 w-full rounded-2xl border px-3 py-2 text-sm outline-none"
            style={{ background: 'var(--uml-surface-input)', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' }}
          >
            <option value="groceries">Groceries</option>
            <option value="mountain-gear">Mountain gear</option>
            <option value="carpool">Carpool</option>
          </select>
        </label>
        <button
          type="submit"
          data-bot="group-checklist-add"
          className="inline-flex items-center justify-center gap-1 rounded-full px-4 py-2 text-sm font-semibold"
          style={{ background: 'var(--uml-glacier)', color: 'var(--uml-gold-ink)' }}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add
        </button>
      </form>
      {addError ? (
        <p className="mt-2 text-xs" data-bot="group-checklist-add-error" style={{ color: 'var(--uml-danger)' }}>
          {addError}
        </p>
      ) : null}

      <div className="group-check-controls mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot="group-checklist-copy-link"
          onClick={() => void copyValue(share, 'link')}
          className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold"
          style={{ background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)' }}
        >
          {copied === 'link' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied === 'link' ? 'Link copied' : 'Copy share link'}
        </button>
        <button
          type="button"
          data-bot="group-checklist-copy-text"
          onClick={() => void copyValue(summary, 'text')}
          className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm"
          style={{ borderColor: 'var(--uml-line)', color: 'var(--uml-ink)', background: 'transparent' }}
        >
          {copied === 'text' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied === 'text' ? 'Note copied' : 'Copy text checklist'}
        </button>
      </div>
      <label className="mt-4 block text-xs" style={{ color: 'var(--uml-muted)' }}>
        Share link
        <input
          readOnly
          data-bot="group-checklist-share-url"
          value={share}
          className="mt-1 w-full rounded-2xl border px-3 py-2 text-xs outline-none"
          style={{ background: 'var(--uml-surface-input)', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' }}
        />
      </label>
      <pre
        data-bot="group-checklist-summary"
        className="mt-4 whitespace-pre-wrap rounded-3xl border p-4 text-xs leading-relaxed"
        style={{ borderColor: 'var(--uml-line)', background: 'var(--uml-bg)', color: 'var(--uml-ink)' }}
      >
        {summary}
      </pre>
    </section>
  );
}
