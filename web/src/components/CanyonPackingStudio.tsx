import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CloudSnow, Copy, Minus, Plus, Printer, Waves } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import { usePublicConditions } from '../lib/public-conditions';
import {
  PACK_ACTIVITIES,
  PACK_SEASONS,
  buildPackingChecklist,
  defaultPackActivities,
  exportPackingList,
  packingConditionsFromPublic,
  packingItemIds,
  packingProgress,
  packingStorageKey,
  readPackingChecks,
  seasonFromMonth,
  togglePackingCheck,
  writePackingChecks,
  type PackActivity,
  type PackCheckState,
  type PackParty,
  type PackSeason,
  type PackingConditionsStatus,
  type PackingLiveConditions,
} from '../lib/packing-concierge';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Motion stays off when the guest asks for less of it.
 */
const STUDIO_CSS = `
[data-bot="canyon-packing-studio"] {
  color: var(--uml-ink);
}
html[data-theme="snow"] [data-bot="canyon-packing-studio"] {
  background:
    linear-gradient(180deg, rgba(196, 146, 58, 0.1), transparent 148px),
    var(--uml-card);
  box-shadow: 0 18px 40px rgba(28, 43, 39, 0.06);
}
:root:not([data-theme="snow"]) [data-bot="canyon-packing-studio"] {
  background:
    linear-gradient(180deg, rgba(212, 181, 106, 0.12), transparent 148px),
    var(--uml-card);
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.28);
}
[data-bot="canyon-packing-studio"] button:focus-visible,
[data-bot="canyon-packing-studio"] input:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="canyon-packing-studio"] .packing-live-dot {
    animation: packing-pulse 2.4s ease-out infinite;
  }
  [data-bot="canyon-packing-studio"] .packing-bar-fill {
    transition: width 240ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="canyon-packing-studio"] .packing-live-dot,
  [data-bot="canyon-packing-studio"] .packing-bar-fill,
  [data-bot="canyon-packing-studio"] .packing-check,
  [data-bot="canyon-packing-studio"] button {
    transition: none !important;
    animation: none !important;
  }
}
@keyframes packing-pulse {
  0% { transform: scale(1); opacity: 0.9; }
  70% { transform: scale(1.7); opacity: 0; }
  100% { opacity: 0; }
}
@media print {
  [data-bot="canyon-packing-studio"] .packing-controls,
  [data-bot="canyon-packing-studio"] .packing-actions {
    display: none !important;
  }
  [data-bot="canyon-packing-studio"] {
    box-shadow: none !important;
    background: white !important;
    color: black !important;
  }
}
`;

function browserStorage(): Pick<Storage, 'getItem' | 'setItem'> | undefined {
  return typeof window === 'undefined' ? undefined : window.localStorage;
}

function chipClass(active: boolean): string {
  return active
    ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
    : 'border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]';
}

function Stepper({
  label,
  value,
  min,
  max,
  bot,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  bot: string;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--uml-line)] px-3 py-2" data-bot={bot}>
      <span className="text-xs text-[var(--uml-ink)]">{label}</span>
      <span className="flex items-center gap-1">
        <button
          type="button"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--uml-line)] text-[var(--uml-muted)] disabled:opacity-40"
          aria-label={`Fewer ${label}`}
          data-bot={`${bot}-minus`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
        >
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <span className="uml-num w-6 text-center text-sm">{value}</span>
        <button
          type="button"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--uml-line)] text-[var(--uml-muted)] disabled:opacity-40"
          aria-label={`More ${label}`}
          data-bot={`${bot}-plus`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </span>
    </div>
  );
}

export function CanyonPackingStudio({
  house,
  conditions,
}: {
  house: HouseId;
  /** Pass a fetched payload, or null to stay on seasonal guidance. Omit to read /api/public/conditions. */
  conditions?: PackingLiveConditions | null;
}) {
  const fetched = usePublicConditions();
  const [season, setSeason] = useState<PackSeason>(() => seasonFromMonth(new Date().getMonth() + 1));
  const [activities, setActivities] = useState<PackActivity[]>(() =>
    defaultPackActivities(house, seasonFromMonth(new Date().getMonth() + 1)),
  );
  const [party, setParty] = useState<PackParty>({ adults: 2, kids: 0, toddlers: 0, dogs: 0 });
  const storageKey = packingStorageKey(house, season);
  const [checkKey, setCheckKey] = useState(storageKey);
  const [checks, setChecks] = useState<PackCheckState>(() => readPackingChecks(browserStorage(), storageKey));
  const [copyNote, setCopyNote] = useState('');

  if (storageKey !== checkKey) {
    setCheckKey(storageKey);
    setChecks(readPackingChecks(browserStorage(), storageKey));
  }

  const controlled = conditions !== undefined;
  const conditionsStatus: PackingConditionsStatus | undefined = controlled
    ? undefined
    : fetched.kind === 'loading'
      ? 'loading'
      : fetched.kind === 'off'
        ? 'unavailable'
        : undefined;
  const live = controlled ? conditions : fetched.kind === 'live' ? packingConditionsFromPublic(fetched.data, house) : null;

  const checklist = useMemo(
    () =>
      buildPackingChecklist({
        house,
        season,
        activities,
        party,
        conditions: live,
        ...(conditionsStatus ? { conditionsStatus } : {}),
      }),
    [house, season, activities, party, live, conditionsStatus],
  );

  const progress = packingProgress(packingItemIds(checklist), checks);

  useEffect(() => {
    if (!copyNote) return;
    const id = window.setTimeout(() => setCopyNote(''), 1800);
    return () => window.clearTimeout(id);
  }, [copyNote]);

  function chooseSeason(next: PackSeason) {
    setSeason(next);
    setActivities(defaultPackActivities(house, next));
  }

  function toggleActivity(id: PackActivity) {
    setActivities((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function toggleItem(id: string) {
    setChecks((current) => {
      const next = togglePackingCheck(current, id);
      writePackingChecks(browserStorage(), storageKey, next);
      return next;
    });
  }

  function copyList() {
    const text = exportPackingList(checklist, checks);
    const clipboard = navigator.clipboard;
    if (!clipboard?.writeText) {
      setCopyNote('Copy is unavailable in this browser.');
      return;
    }
    void clipboard.writeText(text).then(
      () => setCopyNote('Copied'),
      () => setCopyNote('Copy failed. You can still print the list.'),
    );
  }

  return (
    <section
      className="uml-panel packing-studio rounded-3xl p-5 sm:p-6"
      data-bot="canyon-packing-studio"
      data-themes="alpine-pine fresh-snow"
      data-house={house}
      data-season={season}
      data-state={checklist.conditionsStatus}
      aria-label={`Packing list for ${checklist.houseName}`}
    >
      <style>{STUDIO_CSS}</style>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="uml-kicker">Live canyon packing</p>
          <h2 className="mt-1 font-display text-3xl">What to pack for {checklist.houseName.replace(/^The /, '')}</h2>
          <p className="mt-2 text-sm text-[var(--uml-muted)]">{checklist.intro}</p>
        </div>
        <p
          className="inline-flex max-w-md items-center gap-2 rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs text-[var(--uml-ink)]"
          data-bot="packing-live-badge"
          data-state={checklist.conditionsStatus}
        >
          {checklist.conditionsStatus === 'live' ? (
            <span className="packing-live-dot inline-block h-2 w-2 shrink-0 rounded-full bg-[var(--uml-success)]" aria-hidden="true" />
          ) : checklist.conditionsStatus === 'loading' ? (
            <CloudSnow className="h-3.5 w-3.5 shrink-0 text-[var(--uml-gold)]" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--uml-gold)]" aria-hidden="true" />
          )}
          <span>{checklist.liveBadge ?? checklist.conditionsNote}</span>
        </p>
      </div>

      {checklist.liveBadge ? <p className="mt-3 max-w-3xl text-xs leading-relaxed text-[var(--uml-muted)]">{checklist.conditionsNote}</p> : null}
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]">{checklist.seasonalGuidance}</p>

      <div className="packing-controls mt-5 space-y-4">
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Season">
          {PACK_SEASONS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={season === item.id}
              data-bot={`packing-season-${item.id}`}
              onClick={() => chooseSeason(item.id)}
              className={`rounded-full border px-3 py-1.5 text-xs ${chipClass(season === item.id)}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5" aria-label="Plans">
          {PACK_ACTIVITIES.map((item) => {
            const on = activities.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={on}
                data-bot={`packing-activity-${item.id}`}
                onClick={() => toggleActivity(item.id)}
                className={`rounded-full border px-3 py-1.5 text-xs ${chipClass(on)}`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Stepper label="Adults" value={party.adults} min={1} max={30} bot="packing-party-adults" onChange={(adults) => setParty((current) => ({ ...current, adults }))} />
          <Stepper label="Kids" value={party.kids} min={0} max={20} bot="packing-party-kids" onChange={(kids) => setParty((current) => ({ ...current, kids }))} />
          <Stepper label="Toddlers" value={party.toddlers} min={0} max={10} bot="packing-party-toddlers" onChange={(toddlers) => setParty((current) => ({ ...current, toddlers }))} />
          <Stepper label="Dogs" value={party.dogs} min={0} max={8} bot="packing-party-dogs" onChange={(dogs) => setParty((current) => ({ ...current, dogs }))} />
        </div>
      </div>

      {checklist.advisories.length > 0 ? (
        <div className="mt-5 grid gap-2">
          {checklist.advisories.map((advisory) => (
            <article
              key={advisory.id}
              className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)]/50 px-4 py-3"
              data-bot={`packing-advisory-${advisory.id}`}
              data-tone={advisory.tone}
              data-live={advisory.live ? 'yes' : 'no'}
            >
              <p className="flex items-center gap-2 text-sm font-semibold">
                {advisory.tone === 'water' ? (
                  <Waves className="h-4 w-4 text-[var(--uml-gold)]" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-[var(--uml-gold)]" aria-hidden="true" />
                )}
                {advisory.title}
                <span className="text-[10px] font-normal uppercase tracking-wider text-[var(--uml-muted)]">
                  {advisory.live ? 'Live reading' : 'Seasonal'}
                </span>
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--uml-muted)]">{advisory.body}</p>
            </article>
          ))}
        </div>
      ) : null}

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(17rem,0.85fr)]">
        <div data-bot="packing-list">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h3 className="font-display text-2xl">What to pack</h3>
            <p className="uml-num text-xs text-[var(--uml-muted)]">
              {progress.done} of {progress.total} packed
            </p>
          </div>
          <div
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--uml-line)]"
            role="progressbar"
            aria-valuenow={progress.done}
            aria-valuemin={0}
            aria-valuemax={Math.max(progress.total, 1)}
            aria-label="Packing progress"
            data-bot="packing-progress"
          >
            <div className="packing-bar-fill h-full rounded-full bg-[var(--uml-gold)]" style={{ width: `${progress.percent}%` }} />
          </div>
          <div className="mt-4 space-y-5">
            {checklist.categories.map((category) => (
              <section key={category.id} aria-label={category.title}>
                <h4 className="uml-kicker">{category.title}</h4>
                <ul className="mt-2 space-y-2">
                  {category.items.map((entry) => (
                    <li key={entry.id} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)]/40 px-3 py-2.5">
                      <label className="flex cursor-pointer items-start gap-3">
                        <input
                          type="checkbox"
                          className="packing-check mt-1 h-4 w-4 shrink-0 accent-[var(--uml-gold)]"
                          checked={checks[entry.id] === true}
                          data-bot={`packing-check-${entry.id}`}
                          onChange={() => toggleItem(entry.id)}
                        />
                        <span>
                          {entry.priority === 'essential' ? <span className="uml-kicker text-[10px] text-[var(--uml-gold)]">Essential</span> : null}
                          <span className="block text-sm font-semibold text-[var(--uml-ink)]">{entry.label}</span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-[var(--uml-muted)]">{entry.why}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>

        <aside data-bot="packing-already" aria-label="Already waiting at the house">
          <h3 className="font-display text-2xl">Already waiting at the house</h3>
          <p className="mt-1 text-xs leading-relaxed text-[var(--uml-muted)]">
            Quoted from the published house page. If it is not listed there, it is not listed here.
          </p>
          <ul className="mt-3 space-y-2">
            {checklist.alreadyAtHouse.map((entry) => (
              <li
                key={entry.id}
                className="rounded-2xl border border-[var(--uml-line)] px-3 py-2.5"
                data-bot={`packing-waiting-${entry.id}`}
                data-place={entry.place}
              >
                <p className="text-[10px] uppercase tracking-wider text-[var(--uml-gold)]">
                  {entry.place === 'walk' ? 'Short walk' : 'At the house'}
                </p>
                <p className="mt-0.5 text-sm font-semibold">{entry.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--uml-muted)]">{entry.detail}</p>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <div className="packing-actions mt-6 flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-bot="packing-copy"
          onClick={copyList}
          className="inline-flex items-center gap-2 rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-4 py-2 text-xs font-semibold text-[var(--uml-gold-ink)]"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy Packing List
        </button>
        <button
          type="button"
          data-bot="packing-print"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-4 py-2 text-xs text-[var(--uml-ink)]"
        >
          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
          Print Checklist
        </button>
        <p className="text-xs text-[var(--uml-muted)]" aria-live="polite">
          {copyNote || 'Checks stay on this browser. This list does not hold dates.'}
        </p>
      </div>
    </section>
  );
}
