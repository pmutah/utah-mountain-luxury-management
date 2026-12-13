/**
 * Side 1 owner desk for vetted local concierge partners.
 *
 * Alpine Pine and Fresh Snow both read `--uml-*` tokens.
 * The directory starts empty. A partner session passes `hideLindon` and never
 * sees the Lindon House. Guest snippet text leaves host notes, referral totals,
 * prices, and booking language out.
 */
import * as React from 'react';
import { ConciergeBell, Copy, Download } from 'lucide-react';
import {
  CATEGORY_LABEL,
  HOUSE_LABEL,
  PARTNER_CATEGORIES,
  PARTNER_SEASONS,
  PARTNER_STATUSES,
  SEASON_LABEL,
  STATUS_LABEL,
  buildGuestConciergeSnippet,
  categoryStarterSlots,
  deletePartner,
  emptyPartnerDirectory,
  exportPartnersCsv,
  exportPartnersJson,
  houseFact,
  isPartnerCategory,
  isPartnerSeason,
  isPartnerStatus,
  listPartners,
  loadPartnerDirectory,
  logPartnerReferral,
  partnerDraftRefusal,
  partnerRefusalMessage,
  savePartner,
  savePartnerDirectory,
  seasonFromDate,
  summarizePartners,
  togglePartnerStatus,
  visiblePartnerHouses,
  resolvePartnerToday,
  type PartnerCategory,
  type PartnerDirectory,
  type PartnerDraft,
  type PartnerHouseId,
  type PartnerRecord,
  type PartnerRefusal,
  type PartnerSeason,
  type PartnerStatus,
} from '../lib/partner-referrals';

export type PartnerReferralsDeskProps = {
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="partner-referrals-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
  --desk-gold: var(--uml-gold);
  --desk-glacier: var(--uml-glacier);
}
[data-bot="partner-referrals-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="partner-referrals-desk"] button,
[data-bot="partner-referrals-desk"] input,
[data-bot="partner-referrals-desk"] select,
[data-bot="partner-referrals-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="partner-referrals-desk"] *,
  [data-bot="partner-referrals-desk"] *::before,
  [data-bot="partner-referrals-desk"] *::after {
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
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-3 py-2 text-sm text-[var(--uml-ink)]';
const quietButton =
  'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-ink)]';

type HouseFilter = PartnerHouseId | 'all';
type CategoryFilter = PartnerCategory | 'all';
type SeasonFilter = PartnerSeason | 'all';
type StatusFilter = PartnerStatus | 'all';

type Draft = {
  id: string | null;
  name: string;
  category: PartnerCategory;
  houses: PartnerHouseId[];
  season: PartnerSeason;
  status: PartnerStatus;
  guestPerk: string;
  hostNote: string;
};

function blankDraft(hideLindon: boolean): Draft {
  return {
    id: null,
    name: '',
    category: 'private_chef',
    houses: [visiblePartnerHouses(hideLindon)[0] ?? 'river'],
    season: 'year_round',
    status: 'vetting',
    guestPerk: '',
    hostNote: '',
  };
}

function readInitial(hideLindon: boolean): PartnerDirectory {
  try {
    if (typeof window === 'undefined') return emptyPartnerDirectory();
    return loadPartnerDirectory(window.localStorage, { hideLindon });
  } catch {
    return emptyPartnerDirectory();
  }
}

function toEngineDraft(draft: Draft): PartnerDraft {
  return {
    ...(draft.id ? { id: draft.id } : {}),
    name: draft.name,
    category: draft.category,
    houses: draft.houses,
    season: draft.season,
    status: draft.status,
    guestPerk: draft.guestPerk,
    hostNote: draft.hostNote,
  };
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

function statusColor(status: PartnerStatus): string {
  if (status === 'active') return 'var(--uml-success)';
  if (status === 'vetting') return 'var(--uml-gold)';
  if (status === 'seasonal_pause') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function CategoryChart({ counts }: { counts: Record<PartnerCategory, number> }) {
  const width = 720;
  const rowH = 28;
  const height = PARTNER_CATEGORIES.length * rowH + 8;
  const max = Math.max(1, ...PARTNER_CATEGORIES.map((category) => counts[category]));
  return (
    <svg
      role="img"
      aria-labelledby="partner-referrals-chart-title"
      data-bot="partner-referrals-chart"
      viewBox={`0 0 ${width} ${height}`}
      className="mt-3 w-full"
    >
      <title id="partner-referrals-chart-title">Category coverage for active concierge partners</title>
      {PARTNER_CATEGORIES.map((category, index) => {
        const count = counts[category];
        const y = 4 + index * rowH;
        const barW = count === 0 ? 0 : Math.max(4, Math.round((count / max) * 280));
        return (
          <g key={category}>
            <text x="0" y={y + 16} fill="var(--uml-ink)" fontSize="12">
              {CATEGORY_LABEL[category]}
            </text>
            <rect x="230" y={y + 4} width="280" height="14" rx="7" fill="var(--uml-glacier)" opacity="0.35" />
            <rect
              x="230"
              y={y + 4}
              width={barW}
              height="14"
              rx="7"
              fill="var(--uml-gold)"
              data-category={category}
              data-count={count}
            />
            <text x="522" y={y + 16} fill="var(--uml-muted)" fontSize="12">
              {count}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function PartnerReferralsDesk({ hideLindon = false, todayIso }: PartnerReferralsDeskProps) {
  const today = resolvePartnerToday(todayIso);
  const houses = visiblePartnerHouses(hideLindon);
  const [directory, setDirectory] = React.useState<PartnerDirectory>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [season, setSeason] = React.useState<SeasonFilter>('all');
  const [status, setStatus] = React.useState<StatusFilter>('all');
  const [search, setSearch] = React.useState('');
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon));
  const [attempted, setAttempted] = React.useState(false);
  const [nameTouched, setNameTouched] = React.useState(false);
  const [saveError, setSaveError] = React.useState<PartnerRefusal | null>(null);
  const [snippetHouse, setSnippetHouse] = React.useState<PartnerHouseId>(houses[0] ?? 'river');
  const [snippetSeason, setSnippetSeason] = React.useState<PartnerSeason>(() => seasonFromDate(today));
  const [copied, setCopied] = React.useState('');
  const snippetRef = React.useRef<HTMLTextAreaElement>(null);
  const hideRef = React.useRef(hideLindon);

  React.useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    const nextHouses = visiblePartnerHouses(hideLindon);
    setDirectory(readInitial(hideLindon));
    setHouse('all');
    setDraft(blankDraft(hideLindon));
    setSnippetHouse(nextHouses[0] ?? 'river');
    setAttempted(false);
    setNameTouched(false);
    setSaveError(null);
  }, [hideLindon]);

  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const listed = React.useMemo(
    () =>
      listPartners(directory, {
        hideLindon,
        house: activeHouse,
        category,
        season,
        status,
        search,
      }),
    [directory, hideLindon, activeHouse, category, season, status, search],
  );
  const summary = React.useMemo(
    () => summarizePartners(directory, { hideLindon, house: activeHouse }),
    [directory, hideLindon, activeHouse],
  );
  const slots = React.useMemo(() => categoryStarterSlots(directory, { hideLindon }), [directory, hideLindon]);
  const snippet = React.useMemo(
    () => buildGuestConciergeSnippet(directory.partners, { house: snippetHouse, season: snippetSeason, hideLindon }),
    [directory.partners, snippetHouse, snippetSeason, hideLindon],
  );
  const draftIssue = partnerDraftRefusal(toEngineDraft(draft), { hideLindon });
  const dirty = draft.name.trim() !== '' || draft.guestPerk.trim() !== '' || draft.hostNote.trim() !== '';
  const showIssue = draftIssue !== null && (attempted || nameTouched || (draftIssue !== 'name' && dirty));
  const message = showIssue && draftIssue ? partnerRefusalMessage(draftIssue) : saveError ? partnerRefusalMessage(saveError) : '';

  React.useEffect(() => {
    setCopied('');
  }, [snippet]);

  function persist(next: PartnerDirectory) {
    setDirectory(next);
    try {
      if (typeof window === 'undefined') return;
      savePartnerDirectory(window.localStorage, next, { hideLindon });
    } catch {
      /* storage blocked */
    }
  }

  function updateDraft(patch: Partial<Draft>) {
    setSaveError(null);
    setDraft((current) => ({ ...current, ...patch }));
  }

  function toggleHouse(id: PartnerHouseId) {
    setSaveError(null);
    setDraft((current) => {
      const has = current.houses.includes(id);
      const nextHouses = has ? current.houses.filter((item) => item !== id) : [...current.houses, id];
      return { ...current, houses: nextHouses };
    });
  }

  function onSave(event: React.FormEvent) {
    event.preventDefault();
    setAttempted(true);
    const result = savePartner(directory, toEngineDraft(draft), { hideLindon, todayIso: today });
    if (!result.ok) {
      setSaveError(result.reason);
      return;
    }
    setSaveError(null);
    persist(result.directory);
    setDraft(blankDraft(hideLindon));
    setAttempted(false);
    setNameTouched(false);
  }

  function onLog(id: string) {
    const result = logPartnerReferral(directory, id, { hideLindon, todayIso: today });
    if (result.ok) persist(result.directory);
  }

  function onToggle(id: string) {
    const result = togglePartnerStatus(directory, id, { hideLindon, todayIso: today });
    if (result.ok) persist(result.directory);
  }

  function onDelete(id: string) {
    const result = deletePartner(directory, id, { hideLindon });
    if (result.ok) persist(result.directory);
  }

  function onEdit(partner: PartnerRecord) {
    setDraft({
      id: partner.id,
      name: partner.name,
      category: partner.category,
      houses: partner.houses.filter((id) => houses.includes(id)),
      season: partner.season,
      status: partner.status,
      guestPerk: partner.guestPerk,
      hostNote: partner.hostNote,
    });
    setAttempted(false);
    setNameTouched(false);
    setSaveError(null);
  }

  function applySlot(nextCategory: PartnerCategory) {
    setDraft({
      ...blankDraft(hideLindon),
      category: nextCategory,
      name: '',
    });
    setAttempted(false);
    setNameTouched(false);
    setSaveError(null);
  }

  async function onCopy() {
    const area = snippetRef.current;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(snippet);
        setCopied('Copied');
        return;
      }
    } catch {
      /* Fall through to the textarea selection. */
    }
    if (!area) return;
    area.focus();
    area.select();
    try {
      if (typeof document !== 'undefined') document.execCommand('copy');
    } catch {
      /* The selection is the fallback. */
    }
    setCopied('Snippet selected');
  }

  return (
    <section
      data-bot="partner-referrals-desk"
      data-themes="alpine-pine fresh-snow"
      data-hide-lindon={hideLindon ? 'true' : 'false'}
      className="rounded-3xl p-5 sm:p-7"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--uml-muted)]">Owner ops</p>
          <h2 className="font-display mt-1 flex items-center gap-2 text-3xl">
            <ConciergeBell aria-hidden="true" className="h-6 w-6" style={{ color: 'var(--desk-gold)' }} />
            Local concierge partners
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">
            Add the Utah chefs, guides, and outfitters you have actually vetted. The directory starts empty, and a
            referral total stays at zero until you log one.
          </p>
        </div>
      </header>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {houses.map((id) => {
          const fact = houseFact(id);
          return (
            <article
              key={id}
              data-bot="partner-referrals-house-fact"
              data-house={id}
              className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
            >
              <h3 className="font-display text-xl">{fact.label}</h3>
              <p className="mt-1 text-sm text-[var(--uml-ink)]">{fact.place}</p>
              <p className="mt-2 text-sm text-[var(--uml-muted)]">{fact.offers}</p>
              <p className="mt-1 text-sm" style={{ color: 'var(--desk-glacier)' }}>
                {fact.omits}
              </p>
            </article>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2" data-bot="partner-referrals-filters">
        <button
          type="button"
          className={activeHouse === 'all' ? chipOn : chipIdle}
          aria-pressed={activeHouse === 'all'}
          data-bot="partner-referrals-filter-house-all"
          onClick={() => setHouse('all')}
        >
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            className={activeHouse === id ? chipOn : chipIdle}
            aria-pressed={activeHouse === id}
            data-bot={`partner-referrals-filter-house-${id}`}
            onClick={() => setHouse(id)}
          >
            {HOUSE_LABEL[id]}
          </button>
        ))}
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Category
          <select
            className={field}
            data-bot="partner-referrals-filter-category"
            value={category}
            onChange={(event) => {
              const value = event.target.value;
              if (value === 'all' || isPartnerCategory(value)) setCategory(value);
            }}
          >
            <option value="all">All categories</option>
            {PARTNER_CATEGORIES.map((id) => (
              <option key={id} value={id}>
                {CATEGORY_LABEL[id]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Season
          <select
            className={field}
            data-bot="partner-referrals-filter-season"
            value={season}
            onChange={(event) => {
              const value = event.target.value;
              if (value === 'all' || isPartnerSeason(value)) setSeason(value);
            }}
          >
            <option value="all">All seasons</option>
            {PARTNER_SEASONS.map((id) => (
              <option key={id} value={id}>
                {SEASON_LABEL[id]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Status
          <select
            className={field}
            data-bot="partner-referrals-filter-status"
            value={status}
            onChange={(event) => {
              const value = event.target.value;
              if (value === 'all' || isPartnerStatus(value)) setStatus(value);
            }}
          >
            <option value="all">All statuses</option>
            {PARTNER_STATUSES.map((id) => (
              <option key={id} value={id}>
                {STATUS_LABEL[id]}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-48 flex-1 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Search
          <input
            type="search"
            className={field}
            data-bot="partner-referrals-search"
            value={search}
            placeholder="Business, category, or note"
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <article data-bot="partner-referrals-kpi-active" className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3">
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Active Partners</p>
          <p className="font-display text-3xl">{summary.active}</p>
        </article>
        <article
          data-bot="partner-referrals-kpi-categories"
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
        >
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Categories Covered</p>
          <p className="font-display text-3xl">
            {summary.categoriesCovered} / {summary.categoryTotal}
          </p>
        </article>
        <article
          data-bot="partner-referrals-kpi-referrals"
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
        >
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Logged Referrals</p>
          <p className="font-display text-3xl">{summary.loggedReferrals}</p>
        </article>
        <article
          data-bot="partner-referrals-kpi-vetting"
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
        >
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Vetting / Paused</p>
          <p className="font-display text-3xl">{summary.vettingOrPaused}</p>
        </article>
      </div>

      <div className="mt-5 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h3 className="font-display text-2xl">Category coverage</h3>
          <p className="text-sm text-[var(--uml-muted)]" data-bot="partner-referrals-seasonal">
            Seasonal coverage {summary.seasonalCovered} / {summary.seasonTotal}. Year-round partners count toward winter,
            summer, and shoulder.
          </p>
        </div>
        <CategoryChart counts={summary.byCategory} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <form onSubmit={onSave} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4" data-bot="partner-referrals-form">
          <h3 className="font-display text-2xl">{draft.id ? 'Edit partner' : 'Add partner'}</h3>
          <p className="mt-1 text-sm text-[var(--uml-muted)]">Use the real business name. Blank starter slots stay unsaved.</p>
          {slots.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {slots.map((slot) => (
                <button
                  key={slot.category}
                  type="button"
                  className={quietButton}
                  data-bot={`partner-referrals-slot-${slot.category}`}
                  onClick={() => applySlot(slot.category)}
                >
                  {slot.label}
                  <span className="mt-1 block normal-case tracking-normal text-[var(--uml-muted)]">{slot.prompt}</span>
                </button>
              ))}
            </div>
          ) : null}
          <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Business name
            <input
              className={field}
              data-bot="partner-referrals-name"
              value={draft.name}
              maxLength={80}
              autoComplete="off"
              aria-required="true"
              aria-invalid={showIssue && draftIssue === 'name'}
              placeholder="Real business name"
              onChange={(event) => {
                setNameTouched(true);
                updateDraft({ name: event.target.value });
              }}
            />
          </label>
          <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Category
            <select
              className={field}
              data-bot="partner-referrals-category"
              value={draft.category}
              onChange={(event) => {
                const value = event.target.value;
                if (isPartnerCategory(value)) updateDraft({ category: value });
              }}
            >
              {PARTNER_CATEGORIES.map((id) => (
                <option key={id} value={id}>
                  {CATEGORY_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="mt-3">
            <legend className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Houses served</legend>
            <div className="mt-2 flex flex-wrap gap-3">
              {houses.map((id) => (
                <label key={id} className="flex items-center gap-2 text-sm text-[var(--uml-ink)]">
                  <input
                    type="checkbox"
                    checked={draft.houses.includes(id)}
                    value={id}
                    data-bot={`partner-referrals-house-choice-${id}`}
                    onChange={() => toggleHouse(id)}
                  />
                  {HOUSE_LABEL[id]}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Seasonality
            <select
              className={field}
              data-bot="partner-referrals-season"
              value={draft.season}
              onChange={(event) => {
                const value = event.target.value;
                if (isPartnerSeason(value)) updateDraft({ season: value });
              }}
            >
              {PARTNER_SEASONS.map((id) => (
                <option key={id} value={id}>
                  {SEASON_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Status
            <select
              className={field}
              data-bot="partner-referrals-status"
              value={draft.status}
              onChange={(event) => {
                const value = event.target.value;
                if (isPartnerStatus(value)) updateDraft({ status: value });
              }}
            >
              {PARTNER_STATUSES.map((id) => (
                <option key={id} value={id}>
                  {STATUS_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Guest perk note
            <textarea
              className={field}
              data-bot="partner-referrals-perk"
              rows={3}
              maxLength={320}
              value={draft.guestPerk}
              placeholder="What the guest can expect"
              onChange={(event) => updateDraft({ guestPerk: event.target.value })}
            />
          </label>
          <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Internal host note
            <textarea
              className={field}
              data-bot="partner-referrals-host-note"
              rows={3}
              maxLength={400}
              value={draft.hostNote}
              placeholder="Stays on this desk"
              onChange={(event) => updateDraft({ hostNote: event.target.value })}
            />
          </label>
          {message ? (
            <p role="alert" className="mt-3 text-sm" style={{ color: 'var(--uml-danger)' }} data-bot="partner-referrals-refusal">
              {message}
            </p>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" className={chipOn} data-bot="partner-referrals-save">
              {draft.id ? 'Save partner' : 'Add partner'}
            </button>
            <button
              type="button"
              className={quietButton}
              data-bot="partner-referrals-cancel"
              onClick={() => {
                setDraft(blankDraft(hideLindon));
                setAttempted(false);
                setNameTouched(false);
                setSaveError(null);
              }}
            >
              Clear
            </button>
          </div>
        </form>

        <div data-bot="partner-referrals-list" data-count={listed.length} className="space-y-3">
          {directory.partners.length === 0 ? (
            <p data-bot="partner-referrals-empty" className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 text-sm text-[var(--uml-muted)]">
              No partners yet. Add a real business you have vetted. This directory starts empty.
            </p>
          ) : listed.length === 0 ? (
            <p data-bot="partner-referrals-no-match" className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 text-sm text-[var(--uml-muted)]">
              No partners match these filters.
            </p>
          ) : (
            listed.map((partner) => (
              <article
                key={partner.id}
                data-bot="partner-referrals-card"
                data-id={partner.id}
                data-status={partner.status}
                data-category={partner.category}
                className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
                style={{ borderLeft: `3px solid ${statusColor(partner.status)}` }}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
                      {CATEGORY_LABEL[partner.category]} · {SEASON_LABEL[partner.season]}
                    </p>
                    <h3 className="font-display mt-1 text-2xl">{partner.name}</h3>
                  </div>
                  <p className="text-xs uppercase tracking-[0.16em]" style={{ color: statusColor(partner.status) }}>
                    {STATUS_LABEL[partner.status]}
                  </p>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {partner.houses.map((id) => (
                    <span
                      key={id}
                      data-bot="partner-referrals-house-badge"
                      data-house={id}
                      className="rounded-full border border-[var(--uml-line)] px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]"
                    >
                      {HOUSE_LABEL[id]}
                    </span>
                  ))}
                </div>
                {partner.guestPerk ? <p className="mt-3 text-sm text-[var(--uml-ink)]">{partner.guestPerk}</p> : null}
                {partner.hostNote ? (
                  <p className="mt-2 text-sm text-[var(--uml-muted)]">
                    <span className="uppercase tracking-[0.14em]">Internal host note. </span>
                    {partner.hostNote}
                  </p>
                ) : null}
                <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="partner-referrals-count">
                  Logged referrals {partner.referralCount}.{' '}
                  {partner.lastReferredIso ? `Last referred ${partner.lastReferredIso}.` : 'No referrals logged yet.'}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className={chipOn} data-bot={`partner-referrals-log-${partner.id}`} onClick={() => onLog(partner.id)}>
                    Log referral
                  </button>
                  <button
                    type="button"
                    className={quietButton}
                    data-bot={`partner-referrals-toggle-${partner.id}`}
                    onClick={() => onToggle(partner.id)}
                  >
                    Toggle status
                  </button>
                  <button type="button" className={quietButton} data-bot={`partner-referrals-edit-${partner.id}`} onClick={() => onEdit(partner)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className={quietButton}
                    style={{ color: 'var(--uml-danger)' }}
                    data-bot={`partner-referrals-delete-${partner.id}`}
                    onClick={() => onDelete(partner.id)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </div>

      <section className="mt-5 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4" data-bot="partner-referrals-snippet-panel">
        <h3 className="font-display text-2xl">Guest-safe concierge snippet</h3>
        <p className="mt-1 text-sm text-[var(--uml-muted)]">
          Active partners for the house and season only. Host notes and referral totals stay off this note.
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            House
            <select
              className={field}
              data-bot="partner-referrals-snippet-house"
              value={snippetHouse}
              onChange={(event) => {
                const value = event.target.value;
                if (isPartnerHouseChoice(value, houses)) setSnippetHouse(value);
              }}
            >
              {houses.map((id) => (
                <option key={id} value={id}>
                  {HOUSE_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Season
            <select
              className={field}
              data-bot="partner-referrals-snippet-season"
              value={snippetSeason}
              onChange={(event) => {
                const value = event.target.value;
                if (isPartnerSeason(value)) setSnippetSeason(value);
              }}
            >
              {PARTNER_SEASONS.map((id) => (
                <option key={id} value={id}>
                  {SEASON_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <textarea
          ref={snippetRef}
          readOnly
          rows={10}
          className={`${field} mt-3`}
          data-bot="partner-referrals-snippet"
          value={snippet}
          aria-label="Guest concierge snippet"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className={chipOn} data-bot="partner-referrals-copy" onClick={() => void onCopy()}>
            <Copy aria-hidden="true" className="mr-1 inline h-4 w-4" />
            Copy snippet
          </button>
          <button
            type="button"
            className={quietButton}
            data-bot="partner-referrals-download-csv"
            onClick={() => download(`concierge-partners-${today}.csv`, 'text/csv;charset=utf-8', exportPartnersCsv(directory, { hideLindon }))}
          >
            <Download aria-hidden="true" className="mr-1 inline h-4 w-4" />
            Download CSV
          </button>
          <button
            type="button"
            className={quietButton}
            data-bot="partner-referrals-download-json"
            onClick={() =>
              download(
                `concierge-partners-${today}.json`,
                'application/json;charset=utf-8',
                exportPartnersJson(directory, { hideLindon }),
              )
            }
          >
            Download JSON
          </button>
          {copied ? (
            <p className="text-sm text-[var(--uml-muted)]" data-bot="partner-referrals-copy-state" aria-live="polite">
              {copied}
            </p>
          ) : null}
        </div>
      </section>
    </section>
  );
}

function isPartnerHouseChoice(value: string, houses: readonly PartnerHouseId[]): value is PartnerHouseId {
  return houses.some((house) => house === value);
}
