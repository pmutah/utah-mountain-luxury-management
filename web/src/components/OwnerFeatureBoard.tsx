import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  FEATURE_BOARD,
  audienceLabel,
  boardCounts,
  confirmFeature,
  countsLine,
  fetchFeatureBoard,
  fetchPublicFeatureFlags,
  nextSwitchIndex,
  postFeatureToggle,
  publishConfirmedFlags,
  statusLabel,
  type BoardPayload,
  type FeatureConfirm,
  type PublicRead,
} from '../lib/platform/owner-feature-board';

type FilterId = 'all' | 'guest' | 'owner';

const FILTERS: readonly { id: FilterId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'guest', label: 'Guest' },
  { id: 'owner', label: 'Owner' },
];

/**
 * Cinematic owner board for the 24 governed features.
 *
 * A row is On only after `/api/public/site-control` returns that flag true.
 * The save response is never treated as public. In-flight and failed reads stay
 * Pending or Unconfirmed.
 */
export function OwnerFeatureBoard() {
  const [board, setBoard] = useState<BoardPayload | null>(null);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [publicRead, setPublicRead] = useState<PublicRead>({ phase: 'pending' });
  const [inflightId, setInflightId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterId>('all');
  const gen = useRef(0);

  const refresh = useCallback(async () => {
    const token = ++gen.current;
    setInflightId(null);
    setActionError(null);
    setPublicRead({ phase: 'pending' });
    const [nextBoard, nextPublic] = await Promise.all([fetchFeatureBoard(fetch), fetchPublicFeatureFlags(fetch)]);
    if (gen.current !== token) return;
    if (nextBoard.ok) {
      setBoard(nextBoard.board);
      setBoardError(null);
    } else {
      setBoard(null);
      setBoardError(nextBoard.error);
    }
    setPublicRead(nextPublic);
    if (nextPublic.phase === 'ready') {
      publishConfirmedFlags({ version: nextPublic.version, liveFlags: nextPublic.liveFlags });
    }
  }, []);

  useEffect(() => {
    void refresh();
    return () => { gen.current++; };
  }, [refresh]);

  const synced = publicRead.phase === 'ready' && publicRead.version === board?.version;
  useEffect(() => {
    if (!board || inflightId || synced || publicRead.phase === 'pending') return;
    const timer = window.setTimeout(() => void refresh(), 10_000);
    return () => window.clearTimeout(timer);
  }, [board, inflightId, synced, publicRead, refresh]);

  function confirmFor(id: string): FeatureConfirm {
    if (publicRead.phase === 'pending' || inflightId === id) return 'pending';
    return confirmFeature(publicRead, id);
  }

  async function commit(id: string, enabled: boolean) {
    const current = board;
    if (!current || inflightId || !synced) return;
    const token = ++gen.current;
    setInflightId(id);
    setActionError(null);
    const saved = await postFeatureToggle(fetch, { id, enabled, expectedVersion: current.version });
    if (gen.current !== token) return;
    if (!saved.ok) {
      setActionError(saved.error);
      if (saved.status === 409) {
        setPublicRead({ phase: 'pending' });
        const [nextBoard, nextPublic] = await Promise.all([fetchFeatureBoard(fetch), fetchPublicFeatureFlags(fetch)]);
        if (gen.current !== token) return;
        if (nextBoard.ok) {
          setBoard(nextBoard.board);
          setBoardError(null);
        } else setBoardError(nextBoard.error);
        setPublicRead(nextPublic);
        if (nextPublic.phase === 'ready') {
          publishConfirmedFlags({ version: nextPublic.version, liveFlags: nextPublic.liveFlags });
        }
      }
      setInflightId(null);
      return;
    }
    setBoard({
      ...current,
      version: saved.version,
      features: current.features.map((row) => row.id === id
        ? { ...row, storedEnabled: enabled, registryStatus: enabled ? 'live' : 'disabled' }
        : row),
    });
    const nextPublic = await fetchPublicFeatureFlags(fetch);
    if (gen.current !== token) return;
    setPublicRead(nextPublic);
    if (nextPublic.phase === 'ready') {
      publishConfirmedFlags({ version: nextPublic.version, liveFlags: nextPublic.liveFlags });
    }
    const confirmed = nextPublic.phase === 'ready' && nextPublic.version >= saved.version && nextPublic.liveFlags[id] === enabled;
    if (!confirmed) setActionError('Saved. Waiting for the public site to confirm the new setting.');
    setInflightId(null);
  }

  const confirms = FEATURE_BOARD.map((feature) => confirmFor(feature.id));
  const counts = boardCounts(
    confirms,
    FEATURE_BOARD.map((feature) => feature.audience),
  );
  const visible = FEATURE_BOARD.filter((feature) => filter === 'all' || feature.audience === filter);
  const alert = actionError ?? boardError ?? (publicRead.phase === 'unconfirmed' ? 'The public site did not answer. Nothing is marked on.' : null);

  function onListKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-feature-switch]')];
    const current = buttons.findIndex((button) => button === document.activeElement);
    const next = nextSwitchIndex(current, buttons.length, event.key);
    if (next === null) return;
    event.preventDefault();
    buttons[next]?.focus();
  }

  return (
    <section className="uml-feature-board uml-panel rounded-3xl p-6 sm:p-8" data-bot="owner-feature-board" aria-labelledby="owner-feature-board-title">
      <style>{BOARD_CSS}</style>
      <div className="uml-feature-frame">
        <p className="uml-kicker">Owner board</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="owner-feature-board-title" className="font-display text-5xl">Feature controls</h2>
            <p className="mt-2 max-w-xl text-sm text-[var(--uml-muted)]">
              Switch one feature at a time. On and Off reflect the public site. Owner features control the desks shown here. No switch moves the domain or connects a vendor.
            </p>
          </div>
          <button type="button" className="uml-feature-refresh" data-bot="feature-board-refresh" disabled={!!inflightId} onClick={() => void refresh()}>
            Refresh
          </button>
        </div>
        <p
          className="uml-feature-counts"
          data-bot="feature-board-counts"
          data-count-on={counts.live}
          data-count-off={counts.off}
          data-count-pending={counts.pending}
          data-count-unconfirmed={counts.unconfirmed}
          data-count-guest={counts.guest}
          data-count-owner={counts.owner}
          aria-live="polite"
        >
          {countsLine(counts)}
          {board ? ` · Revision ${board.version}` : ''}
        </p>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Show guest or owner features">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={filter === item.id ? 'uml-feature-filter is-on' : 'uml-feature-filter'}
              aria-pressed={filter === item.id}
              data-bot={`feature-filter-${item.id}`}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        {alert && (
          <p className="uml-feature-alert" role="alert" data-bot="feature-board-error">
            {alert}
          </p>
        )}
        <ul className="uml-feature-list" aria-label="Feature switches" onKeyDown={onListKeyDown}>
          {visible.map((feature) => {
            const server = board?.features.find((row) => row.id === feature.id);
            const confirm = confirmFor(feature.id);
            const label = feature.id === 'destination-seo-hubs-cutover' ? 'Destination guides & SEO hubs' : server?.label || feature.label;
            const canToggle = synced && server?.present && inflightId === null && (confirm === 'live' || confirm === 'off');
            const action = confirm === 'live' ? 'Turn off' : confirm === 'off' ? 'Turn on' : 'Waiting for the public site';
            return (
              <li key={feature.id}>
                <button
                  type="button"
                  id={`feature-switch-${feature.id}`}
                  className="uml-feature-switch"
                  role="switch"
                  aria-checked={confirm === 'live'}
                  aria-label={`${label}: ${statusLabel(confirm)}`}
                  aria-disabled={!canToggle}
                  aria-busy={inflightId === feature.id}
                  data-feature-switch=""
                  data-bot={`feature-toggle-${feature.id}`}
                  data-confirm={confirm}
                  data-public={confirm === 'live' ? 'on' : confirm === 'off' ? 'off' : confirm === 'pending' ? 'pending' : 'unconfirmed'}
                  onClick={() => {
                    if (!canToggle) return;
                    void commit(feature.id, confirm === 'off');
                  }}
                >
                  <span className="uml-feature-copy">
                    <span className="uml-feature-audience">{audienceLabel(feature)}</span>
                    <span className="uml-feature-name">{label}</span>
                    {server && (server.storedEnabled !== (confirm === 'live') || !synced) ? (
                      <span className="uml-feature-hint">Saved: {server.storedEnabled ? 'On' : 'Off'} · revision {board?.version}</span>
                    ) : null}
                  </span>
                  <span className="uml-feature-state" data-bot={`feature-status-${feature.id}`}>
                    <span className={`uml-feature-pip is-${confirm}`} aria-hidden="true" />
                    {statusLabel(confirm)}
                    <span className="uml-feature-action">{action}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

const BOARD_CSS = `
.uml-feature-board { position: relative; overflow: hidden; }
.uml-feature-frame { position: relative; z-index: 1; }
.uml-feature-board h2 { letter-spacing: -0.03em; }
.uml-feature-counts { margin-top: 1.25rem; font-size: 0.82rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--uml-gold, #d4b56a); }
.uml-feature-refresh, .uml-feature-filter {
  border: 1px solid var(--uml-line, rgba(212, 181, 106, 0.35));
  background: transparent;
  color: var(--uml-ink, #f4f1ea);
  border-radius: 999px;
  min-height: 44px;
  padding: 0.4rem 1rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  font-size: 0.72rem;
}
.uml-feature-filter.is-on, .uml-feature-refresh { background: var(--uml-gold, #d4b56a); color: var(--uml-gold-ink, #1a1408); }
.uml-feature-alert { margin-top: 1rem; border: 1px solid var(--uml-line, rgba(212, 181, 106, 0.35)); border-radius: 1rem; padding: 0.75rem 1rem; font-size: 0.9rem; }
.uml-feature-list { list-style: none; margin: 1.25rem 0 0; padding: 0; display: grid; gap: 0.65rem; }
.uml-feature-switch {
  width: 100%;
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  text-align: left;
  border: 1px solid var(--uml-line, rgba(212, 181, 106, 0.28));
  background: color-mix(in srgb, var(--uml-card, rgba(16, 36, 33, 0.92)) 88%, transparent);
  color: inherit;
  border-radius: 1.25rem;
  padding: 0.9rem 1rem;
  min-height: 44px;
}
.uml-feature-copy { display: flex; flex-direction: column; gap: 0.15rem; min-width: 0; }
.uml-feature-audience { font-size: 0.68rem; letter-spacing: 0.16em; text-transform: uppercase; color: var(--uml-gold, #d4b56a); }
.uml-feature-name { font-family: "Cormorant Garamond", ui-serif, Georgia, serif; font-size: 1.45rem; line-height: 1.05; }
.uml-feature-hint, .uml-feature-action { display: block; font-size: 0.75rem; color: var(--uml-muted, #8fa39c); }
.uml-feature-state { display: flex; flex-direction: column; align-items: flex-end; gap: 0.2rem; font-size: 0.78rem; letter-spacing: 0.12em; text-transform: uppercase; white-space: nowrap; }
.uml-feature-pip { width: 0.55rem; height: 0.55rem; border-radius: 999px; background: var(--uml-muted, #8fa39c); }
.uml-feature-pip.is-live { background: var(--uml-gold, #d4b56a); }
.uml-feature-pip.is-off { background: var(--uml-glacier, #3d8f8a); }
.uml-feature-board button:focus-visible { outline: 2px solid var(--uml-gold, #d4b56a); outline-offset: 3px; }
@media (prefers-reduced-motion: no-preference) {
  .uml-feature-board::before {
    content: "";
    position: absolute;
    inset: -20% auto auto -30%;
    width: 55%;
    height: 80%;
    background: radial-gradient(circle, rgba(212, 181, 106, 0.16), transparent 68%);
    animation: uml-feature-sheen 14s ease-in-out infinite;
    pointer-events: none;
  }
}
@keyframes uml-feature-sheen { 50% { transform: translate3d(18%, 8%, 0); } }
@media (prefers-reduced-motion: reduce) {
  .uml-feature-board, .uml-feature-board * { animation: none !important; transition: none !important; scroll-behavior: auto !important; }
}
html[data-motion="reduced"] .uml-feature-board, html[data-motion="reduced"] .uml-feature-board * { animation: none !important; transition: none !important; }
`;
