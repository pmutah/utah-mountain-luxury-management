/**
 * Side 1 owner desk for seasonal listing photos and staging.
 *
 * Alpine Pine and Fresh Snow both come from `--uml-*` tokens.
 * The shotlist starts empty. A pack adds the frames the house already publishes.
 * A partner session passes `hideLindon` and never sees Lindon shots.
 * Notes drop door codes, network passwords, phone numbers, and prices.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Camera, Copy, Download } from 'lucide-react';
import {
  FRESH_WINDOW_DAYS,
  FRESHNESS_LABEL,
  HOUSE_LABEL,
  NOTES_LIMIT,
  PHOTO_SEASONS,
  SEASON_LABEL,
  SHOT_FRESHNESS,
  SHOT_STATUSES,
  SHOT_TYPE_LABEL,
  SHOT_TYPES,
  STATUS_LABEL,
  STAGING_CHECKLIST,
  TITLE_LIMIT,
  applyHousePack,
  emptyPhotoRefresh,
  exportPhotoCsv,
  exportPhotoJson,
  listShots,
  loadPhotoRefresh,
  markCapturedToday,
  markPublished,
  photoDeskLead,
  photoRefusalMessage,
  photographerBrief,
  removeShot,
  resolvePhotoToday,
  savePhotoRefresh,
  saveShot,
  shotPacks,
  summarizePhotos,
  visiblePhotoHouses,
  type ListedShot,
  type PhotoHouseId,
  type PhotoRefreshState,
  type PhotoSeason,
  type ShotFreshness,
  type ShotStatus,
  type ShotType,
} from '../lib/photo-refresh';

export type PhotoRefreshDeskProps = {
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="photo-refresh-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="photo-refresh-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="photo-refresh-desk"] button,
[data-bot="photo-refresh-desk"] input,
[data-bot="photo-refresh-desk"] select,
[data-bot="photo-refresh-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="photo-refresh-desk"] *,
  [data-bot="photo-refresh-desk"] *::before,
  [data-bot="photo-refresh-desk"] *::after {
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

type HouseFilter = PhotoHouseId | 'all';
type SeasonFilter = PhotoSeason | 'all';
type StatusFilter = ShotStatus | 'all';
type FreshnessFilter = ShotFreshness | 'all';

type Draft = {
  id: string | null;
  packId: string | null;
  house: PhotoHouseId;
  title: string;
  season: PhotoSeason;
  shotType: ShotType;
  status: ShotStatus;
  notes: string;
};

function blankDraft(hideLindon: boolean): Draft {
  return {
    id: null,
    packId: null,
    house: visiblePhotoHouses(hideLindon)[0] ?? 'river',
    title: '',
    season: 'winter',
    shotType: 'twilight_exterior',
    status: 'planned',
    notes: '',
  };
}

function readInitial(hideLindon: boolean): PhotoRefreshState {
  if (typeof window === 'undefined') return emptyPhotoRefresh();
  return loadPhotoRefresh(window.localStorage, { hideLindon });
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

function freshnessTone(freshness: ShotFreshness): string {
  if (freshness === 'fresh') return 'var(--uml-success)';
  if (freshness === 'refresh_due') return 'var(--uml-gold)';
  return 'var(--uml-muted)';
}

function ShotCard({
  shot,
  onCapture,
  onPublish,
  onEdit,
  onRemove,
}: {
  shot: ListedShot;
  onCapture: (id: string) => void;
  onPublish: (id: string) => void;
  onEdit: (shot: ListedShot) => void;
  onRemove: (id: string) => void;
}) {
  const tone = freshnessTone(shot.freshness);
  return (
    <article
      data-bot="photo-shot"
      data-id={shot.id}
      data-house={shot.house}
      data-season={shot.season}
      data-status={shot.status}
      data-freshness={shot.freshness}
      data-type={shot.shotType}
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      style={{ borderLeft: `3px solid ${tone}` }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
            {shot.houseLabel} · {shot.seasonLabel}
          </p>
          <h3 className="font-display mt-1 text-2xl">{shot.title}</h3>
        </div>
        <p className="text-xs uppercase tracking-[0.16em]" style={{ color: tone }} data-freshness={shot.freshness}>
          {shot.freshnessLabel}
        </p>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        {shot.shotTypeLabel} · {shot.statusLabel}
        {shot.lastCapturedIso ? ` · Captured ${shot.lastCapturedIso}` : ' · Not captured yet'}
      </p>
      {shot.stagingNotes ? <p className="mt-3 text-sm leading-6">{shot.stagingNotes}</p> : null}
      {shot.grounds ? (
        <p className="mt-2 text-xs leading-5 text-[var(--uml-muted)]">From the listing: {shot.grounds}</p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot={`photo-capture-${shot.id}`} className={chipOn} onClick={() => onCapture(shot.id)}>
          Mark captured today
        </button>
        <button
          type="button"
          data-bot={`photo-publish-${shot.id}`}
          className={chipIdle}
          aria-pressed={shot.status === 'published'}
          onClick={() => onPublish(shot.id)}
        >
          Mark published
        </button>
        <button type="button" data-bot={`photo-edit-${shot.id}`} className={chipIdle} onClick={() => onEdit(shot)}>
          Edit
        </button>
        <button type="button" data-bot={`photo-remove-${shot.id}`} className={chipIdle} onClick={() => onRemove(shot.id)}>
          Remove
        </button>
      </div>
    </article>
  );
}

export function PhotoRefreshDesk({ hideLindon = false, todayIso }: PhotoRefreshDeskProps) {
  const today = useMemo(() => resolvePhotoToday(todayIso), [todayIso]);
  const [state, setState] = useState<PhotoRefreshState>(() => readInitial(hideLindon));
  const [house, setHouse] = useState<HouseFilter>('all');
  const [season, setSeason] = useState<SeasonFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [freshnessFilter, setFreshnessFilter] = useState<FreshnessFilter>('all');
  const [draft, setDraft] = useState<Draft>(() => blankDraft(hideLindon));
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);
  const briefRef = useRef<HTMLTextAreaElement | null>(null);
  const hideRef = useRef(hideLindon);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const query = useMemo(
    () => ({
      hideLindon,
      todayIso: today,
      house: activeHouse,
      season,
      status: statusFilter,
      freshness: freshnessFilter,
    }),
    [hideLindon, today, activeHouse, season, statusFilter, freshnessFilter],
  );
  const summary = useMemo(() => summarizePhotos(state, query), [state, query]);
  const shots = useMemo(() => listShots(state, query), [state, query]);
  const brief = useMemo(() => photographerBrief(state, query), [state, query]);
  const packHouses = activeHouse === 'all' ? visiblePhotoHouses(hideLindon) : [activeHouse];
  const formHouses = visiblePhotoHouses(hideLindon);
  const placed = useMemo(() => new Set(state.shots.map((shot) => shot.packId).filter((id): id is string => Boolean(id))), [state.shots]);

  useEffect(() => {
    setCopied(false);
  }, [brief]);

  useEffect(() => {
    if (!copied || typeof window === 'undefined') return;
    const id = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    setState(readInitial(hideLindon));
    setHouse('all');
    setSeason('all');
    setStatusFilter('all');
    setFreshnessFilter('all');
    setDraft(blankDraft(hideLindon));
    setNotice('');
  }, [hideLindon]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    savePhotoRefresh(window.localStorage, state, { hideLindon });
  }, [state, hideLindon]);

  function onPack(id: PhotoHouseId) {
    const result = applyHousePack(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(photoRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice(result.added === 0 ? 'Those shots are already on the desk.' : `Added ${result.added} ${result.added === 1 ? 'shot' : 'shots'}.`);
  }

  function onCapture(id: string) {
    const result = markCapturedToday(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(photoRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Marked captured today.');
  }

  function onPublish(id: string) {
    const result = markPublished(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(photoRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Marked published.');
  }

  function onEdit(shot: ListedShot) {
    setDraft({
      id: shot.id,
      packId: shot.packId,
      house: shot.house,
      title: shot.title,
      season: shot.season,
      shotType: shot.shotType,
      status: shot.status,
      notes: shot.stagingNotes,
    });
    setNotice('Editing this shot.');
  }

  function onRemove(id: string) {
    const result = removeShot(state, id, { hideLindon });
    if (!result.ok) {
      setNotice(photoRefusalMessage(result.reason));
      return;
    }
    if (draft.id === id) setDraft(blankDraft(hideLindon));
    setState(result.state);
    setNotice('Shot removed.');
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = saveShot(
      state,
      {
        id: draft.id ?? undefined,
        house: draft.house,
        title: draft.title,
        season: draft.season,
        shotType: draft.shotType,
        status: draft.status,
        stagingNotes: draft.notes,
        packId: draft.packId,
      },
      { hideLindon, todayIso: today },
    );
    if (!result.ok) {
      setNotice(photoRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setDraft(blankDraft(hideLindon));
    setNotice('Shot saved.');
  }

  function exportCsv() {
    download('uml-photo-refresh.csv', 'text/csv;charset=utf-8', exportPhotoCsv(state, query));
  }

  function exportJson() {
    download('uml-photo-refresh.json', 'application/json;charset=utf-8', exportPhotoJson(state, query));
  }

  async function copyBrief() {
    const text = brief;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setNotice('');
      setCopied(true);
    } catch {
      const node = briefRef.current;
      node?.focus();
      node?.select();
      setCopied(false);
      setNotice('Clipboard was blocked. The brief is selected in the box.');
    }
  }

  const coverageLabel =
    summary.seasonsPresent.length === 0
      ? 'No season is on the desk yet.'
      : summary.seasonsPresent.map((item) => SEASON_LABEL[item]).join(', ');

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="photo-refresh-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-empty={summary.total === 0 ? 'yes' : 'no'}
      aria-label="Seasonal listing photo desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker inline-flex items-center gap-2">
          <Camera size={14} aria-hidden />
          Owner desk
        </p>
        <h2 className="font-display mt-2 text-4xl">Seasonal listing photos</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{photoDeskLead(hideLindon)}</p>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4" data-bot="photo-kpis" aria-label="Shotlist summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="photo-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Shots</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="photo-kpi-published" data-count={summary.published}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Published</p>
          <p className="uml-num mt-1 text-3xl">{summary.published}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="photo-kpi-refresh-due" data-count={summary.refreshDue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Refresh due</p>
          <p className="uml-num mt-1 text-3xl">{summary.refreshDue}</p>
        </div>
        <div
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
          data-bot="photo-kpi-coverage"
          data-coverage={summary.seasonalCoverage}
          data-season-count={summary.seasonCount}
        >
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Seasonal coverage</p>
          <p className="uml-num mt-1 text-3xl">
            {summary.seasonalCoverage}
            <span className="ml-1 text-base text-[var(--uml-muted)]">/ {summary.seasonCount}</span>
          </p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="photo-freshness-note">
        Fresh means captured within {FRESH_WINDOW_DAYS} days. Refresh due means older than that. Needs a shoot means there is no capture date. {coverageLabel}
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="photo-house-filters">
        <button type="button" data-bot="photo-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
          All houses
        </button>
        {formHouses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`photo-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_LABEL[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="photo-season-filters">
        <button type="button" data-bot="photo-season-all" aria-pressed={season === 'all'} className={season === 'all' ? chipOn : chipIdle} onClick={() => setSeason('all')}>
          All seasons
        </button>
        {PHOTO_SEASONS.map((item) => (
          <button
            key={item}
            type="button"
            data-bot={`photo-season-${item}`}
            aria-pressed={season === item}
            className={season === item ? chipOn : chipIdle}
            onClick={() => setSeason(item)}
          >
            {SEASON_LABEL[item]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="photo-status-filters">
        <button type="button" data-bot="photo-status-all" aria-pressed={statusFilter === 'all'} className={statusFilter === 'all' ? chipOn : chipIdle} onClick={() => setStatusFilter('all')}>
          All statuses
        </button>
        {SHOT_STATUSES.map((item) => (
          <button
            key={item}
            type="button"
            data-bot={`photo-status-${item}`}
            aria-pressed={statusFilter === item}
            className={statusFilter === item ? chipOn : chipIdle}
            onClick={() => setStatusFilter(item)}
          >
            {STATUS_LABEL[item]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="photo-freshness-filters">
        <button type="button" data-bot="photo-freshness-all" aria-pressed={freshnessFilter === 'all'} className={freshnessFilter === 'all' ? chipOn : chipIdle} onClick={() => setFreshnessFilter('all')}>
          All freshness
        </button>
        {SHOT_FRESHNESS.map((item) => (
          <button
            key={item}
            type="button"
            data-bot={`photo-freshness-${item}`}
            aria-pressed={freshnessFilter === item}
            className={freshnessFilter === item ? chipOn : chipIdle}
            onClick={() => setFreshnessFilter(item)}
          >
            {FRESHNESS_LABEL[item]}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="photo-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy brief'}
        </button>
        <button type="button" data-bot="photo-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          CSV
        </button>
        <button type="button" data-bot="photo-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          JSON
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="photo-notice">
          {notice}
        </p>
      ) : null}

      <section className="mt-8" data-bot="photo-pack-list">
        <h3 className="font-display text-2xl">Starter packs</h3>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">
          One click adds the frames for that house. The shotlist stays empty until you add a pack.
        </p>
        <div className={`mt-4 grid gap-4 ${packHouses.length > 2 ? 'lg:grid-cols-3' : 'sm:grid-cols-2'}`}>
          {packHouses.map((id) => {
            const packs = shotPacks({ hideLindon, house: id });
            const remaining = packs.filter((pack) => !placed.has(pack.id)).length;
            return (
              <div key={id} className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot={`photo-packs-${id}`}>
                <h4 className="font-display text-xl">{HOUSE_LABEL[id]}</h4>
                <ul className="mt-3 space-y-2">
                  {packs.map((pack) => (
                    <li key={pack.id} data-bot={`photo-pack-item-${pack.id}`} className="text-sm leading-5">
                      {pack.title}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  data-bot={`photo-pack-${id}`}
                  data-remaining={remaining}
                  className={`${chipOn} mt-4`}
                  disabled={remaining === 0}
                  onClick={() => onPack(id)}
                >
                  {remaining === 0 ? 'Pack is on the desk' : `Add ${HOUSE_LABEL[id]} shots`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-8" data-bot="photo-shot-list" data-count={shots.length}>
        <h3 className="font-display text-2xl">Shotlist</h3>
        {shots.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="photo-empty">
            {state.shots.length === 0 ? 'The shotlist is empty.' : 'No shots match these filters.'}
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {shots.map((shot) => (
              <ShotCard key={shot.id} shot={shot} onCapture={onCapture} onPublish={onPublish} onEdit={onEdit} onRemove={onRemove} />
            ))}
          </div>
        )}
      </section>

      <form data-bot="photo-form" className="mt-8 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4" onSubmit={onSubmit}>
        <h3 className="font-display text-2xl">{draft.id ? 'Edit shot' : 'Add a shot'}</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            House
            <select
              id="photo-house"
              data-bot="photo-field-house"
              value={draft.house}
              className={field}
              onChange={(event) => setDraft({ ...draft, house: event.target.value as PhotoHouseId })}
            >
              {formHouses.map((id) => (
                <option key={id} value={id}>
                  {HOUSE_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Title
            <input
              id="photo-title"
              data-bot="photo-field-title"
              value={draft.title}
              maxLength={TITLE_LIMIT}
              autoComplete="off"
              className={field}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            />
          </label>
          <label className="block text-sm">
            Season
            <select
              id="photo-season"
              data-bot="photo-field-season"
              value={draft.season}
              className={field}
              onChange={(event) => setDraft({ ...draft, season: event.target.value as PhotoSeason })}
            >
              {PHOTO_SEASONS.map((item) => (
                <option key={item} value={item}>
                  {SEASON_LABEL[item]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Frame
            <select
              id="photo-type"
              data-bot="photo-field-type"
              value={draft.shotType}
              className={field}
              onChange={(event) => setDraft({ ...draft, shotType: event.target.value as ShotType })}
            >
              {SHOT_TYPES.map((item) => (
                <option key={item} value={item}>
                  {SHOT_TYPE_LABEL[item]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Status
            <select
              id="photo-status"
              data-bot="photo-field-status"
              value={draft.status}
              className={field}
              onChange={(event) => setDraft({ ...draft, status: event.target.value as ShotStatus })}
            >
              {SHOT_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {STATUS_LABEL[item]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="mt-4 block text-sm">
          Staging notes
          <textarea
            id="photo-notes"
            data-bot="photo-field-notes"
            value={draft.notes}
            maxLength={NOTES_LIMIT}
            rows={4}
            className={field}
            onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
          />
        </label>
        <button type="submit" data-bot="photo-save" className={`${chipOn} mt-4`}>
          Save shot
        </button>
      </form>

      <section className="mt-8" data-bot="photo-checklist">
        <h3 className="font-display text-2xl">Staging checklist</h3>
        <ul className="mt-3 space-y-2">
          {STAGING_CHECKLIST.map((item) => (
            <li key={item} className="text-sm leading-6">
              {item}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h3 className="font-display text-2xl">Photographer brief</h3>
        <textarea
          ref={briefRef}
          data-bot="photo-brief"
          readOnly
          value={brief}
          rows={Math.min(28, Math.max(12, brief.split('\n').length + 1))}
          className={`${field} font-mono text-xs leading-5`}
          aria-label="Photographer staging and shotlist brief"
        />
      </section>
    </section>
  );
}
