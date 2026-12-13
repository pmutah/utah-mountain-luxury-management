import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Copy, ExternalLink, MapPin, Waves } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import { usePublicConditions } from '../lib/public-conditions';
import {
  GUIDE_DISCLAIMER,
  RIVER_ACTIVITIES,
  RIVER_SEASONS,
  buildProvoRiverGuide,
  seasonFromMonth,
  type RiverActivityId,
  type RiverSeason,
} from '../lib/provo-river-guide';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Motion stays off when the guest asks for less of it.
 */
const STUDIO_CSS = `
[data-bot="provo-river-guide-studio"] {
  color: var(--uml-ink);
}
html[data-theme="snow"] [data-bot="provo-river-guide-studio"] {
  background:
    linear-gradient(180deg, rgba(196, 146, 58, 0.1), transparent 148px),
    var(--uml-card);
  box-shadow: 0 18px 40px rgba(28, 43, 39, 0.06);
}
:root:not([data-theme="snow"]) [data-bot="provo-river-guide-studio"] {
  background:
    linear-gradient(180deg, rgba(212, 181, 106, 0.12), transparent 148px),
    var(--uml-card);
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.28);
}
[data-bot="provo-river-guide-studio"] button:focus-visible,
[data-bot="provo-river-guide-studio"] a:focus-visible,
[data-bot="provo-river-guide-studio"] input:focus-visible,
[data-bot="provo-river-guide-studio"] summary:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="provo-river-guide-studio"] .provo-live-dot {
    animation: provo-pulse 2.4s ease-out infinite;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="provo-river-guide-studio"] .provo-live-dot,
  [data-bot="provo-river-guide-studio"] button,
  [data-bot="provo-river-guide-studio"] input {
    transition: none !important;
    animation: none !important;
  }
}
@keyframes provo-pulse {
  0% { transform: scale(1); opacity: 0.9; }
  70% { transform: scale(1.7); opacity: 0; }
  100% { opacity: 0; }
}
@media print {
  [data-bot="provo-river-guide-studio"] .provo-controls,
  [data-bot="provo-river-guide-studio"] .provo-actions {
    display: none !important;
  }
  [data-bot="provo-river-guide-studio"] {
    box-shadow: none !important;
    background: white !important;
    color: black !important;
  }
}
`;

function chipClass(active: boolean): string {
  return active
    ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
    : 'border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]';
}

export function ProvoRiverGuideStudio({ house }: { house?: HouseId }) {
  const fetched = usePublicConditions();
  const [season, setSeason] = useState<RiverSeason>(() => seasonFromMonth(new Date().getMonth() + 1));
  const [activity, setActivity] = useState<RiverActivityId>('fly-fishing');
  const [copyNote, setCopyNote] = useState('');

  const guide = useMemo(() => {
    const phase = fetched.kind === 'loading' ? 'loading' : fetched.kind === 'off' ? 'off' : 'ready';
    const gauge =
      fetched.kind === 'live' ? fetched.data.river : fetched.kind === 'off' ? { ok: false as const, reason: fetched.reason } : null;
    const feedReadAt = fetched.kind === 'live' ? fetched.data.readAt : null;
    return buildProvoRiverGuide({ house, season, activity, phase, gauge, feedReadAt });
  }, [activity, fetched, house, season]);

  const checklistKey = `${house ?? 'all'}|${season}|${activity}|${guide.gauge.status}|${guide.gauge.cfs ?? 'x'}|${guide.gauge.tempF ?? 'x'}`;
  const [checkKey, setCheckKey] = useState(checklistKey);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  if (checkKey !== checklistKey) {
    setCheckKey(checklistKey);
    setChecked({});
  }

  useEffect(() => {
    if (!copyNote) return;
    const id = window.setTimeout(() => setCopyNote(''), 2000);
    return () => window.clearTimeout(id);
  }, [copyNote]);

  function copyBriefing() {
    const clipboard = navigator.clipboard;
    if (!clipboard?.writeText) {
      setCopyNote('Copy is unavailable in this browser. The briefing is open below.');
      return;
    }
    void clipboard.writeText(guide.plainText).then(
      () => setCopyNote('Copied'),
      () => setCopyNote('Copy failed. Select the briefing below.'),
    );
  }

  const kicker = house === 'river' ? 'Steps from Vivian Park' : 'Provo River & Provo Canyon';

  return (
    <section
      className="uml-panel rounded-3xl border border-[var(--uml-line)] p-5 text-[var(--uml-ink)] sm:p-6"
      data-bot="provo-river-guide-studio"
      data-themes="alpine-pine fresh-snow"
      data-house={house ?? 'all'}
      data-season={season}
      data-activity={activity}
      data-gauge={guide.gauge.status}
      aria-label="Provo River and Provo Canyon outdoor guide"
    >
      <style>{STUDIO_CSS}</style>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="uml-kicker">{kicker}</p>
          <h2 className="mt-1 font-display text-3xl">
            A river day{guide.houseName ? ` from ${guide.houseName.replace(/^The /, 'the ')}` : ''}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{guide.intro}</p>
        </div>
        <p
          className="inline-flex max-w-md items-center gap-2 rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs text-[var(--uml-ink)]"
          data-bot="provo-gauge-badge"
          data-status={guide.gauge.status}
          data-high={guide.gauge.highRunoff ? 'yes' : 'no'}
          data-spring-bank={guide.gauge.springBankPlan ? 'yes' : 'no'}
        >
          {guide.gauge.status === 'live' && !guide.gauge.highRunoff ? (
            <span className="provo-live-dot inline-block h-2 w-2 shrink-0 rounded-full bg-[var(--uml-success)]" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--uml-gold)]" aria-hidden="true" />
          )}
          <span>{guide.gauge.badge}</span>
        </p>
      </div>

      <article
        className="mt-4 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)]/50 px-4 py-3"
        data-bot="provo-advisory"
        data-tone={guide.advisory.tone}
      >
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <Waves className="h-4 w-4 text-[var(--uml-gold)]" aria-hidden="true" />
          {guide.advisory.title}
          <span className="text-[10px] font-normal uppercase tracking-wider text-[var(--uml-muted)]">
            {guide.advisory.tone === 'live' ? 'Live reading' : 'No flow invented'}
          </span>
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-[var(--uml-muted)]">{guide.advisory.body}</p>
      </article>

      <div className="provo-controls mt-5 space-y-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Season">
          {RIVER_SEASONS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={season === item.id}
              data-bot={`provo-season-${item.id}`}
              onClick={() => setSeason(item.id)}
              className={`rounded-full border px-3 py-1.5 text-xs ${chipClass(season === item.id)}`}
            >
              {item.label}
              <span className="ml-1 opacity-70">{item.months}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Activity">
          {RIVER_ACTIVITIES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={activity === item.id}
              data-bot={`provo-activity-${item.id}`}
              onClick={() => setActivity(item.id)}
              className={`rounded-full border px-3 py-1.5 text-xs ${chipClass(activity === item.id)}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]">{guide.focus}</p>

      <article className="mt-5 rounded-2xl border border-[var(--uml-line)] px-4 py-3" data-bot="provo-calendar">
        <h3 className="font-display text-2xl">
          {guide.calendar.label}
          <span className="ml-2 text-sm text-[var(--uml-muted)]">{guide.calendar.months}</span>
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{guide.calendar.hatch}</p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{guide.calendar.recreation}</p>
        <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[var(--uml-muted)]">
          <li data-bot="provo-calendar-lower">{guide.calendar.lowerProvo}</li>
          <li data-bot="provo-calendar-middle">{guide.calendar.middleProvo}</li>
          <li data-bot="provo-calendar-parkway">{guide.calendar.parkway}</li>
          <li data-bot="provo-calendar-deer">{guide.calendar.deerCreek}</li>
          {guide.calendar.highway ? <li data-bot="provo-calendar-highway">{guide.calendar.highway}</li> : null}
        </ul>
      </article>

      <div className="mt-5 grid gap-3 lg:grid-cols-2" data-bot="provo-places">
        {guide.featuredPlaces.map((place) => (
          <article
            key={place.id}
            className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)]/40 px-4 py-3"
            data-bot={`provo-place-${place.id}`}
          >
            <p className="flex items-center gap-2 text-sm font-semibold">
              <MapPin className="h-4 w-4 shrink-0 text-[var(--uml-gold)]" aria-hidden="true" />
              {place.name}
            </p>
            <p className="mt-1 text-[10px] uppercase tracking-wider text-[var(--uml-gold)]">
              {place.corridor} · {place.elevationFt} ft
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--uml-muted)]">{place.note}</p>
            <p className="mt-2 text-xs text-[var(--uml-ink)]">{place.drives}</p>
            {place.directionsUrl ? (
              <a
                className="mt-2 inline-flex items-center gap-1 text-xs text-[var(--uml-gold)]"
                href={place.directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-bot={`provo-directions-${place.id}`}
              >
                Driving directions
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ) : null}
          </article>
        ))}
      </div>

      <section className="mt-5" aria-label="Drive from each house to Vivian Park" data-bot="provo-house-distances">
        <h3 className="font-display text-2xl">Houses, closest to Vivian Park</h3>
        <ol className="mt-3 grid gap-2 sm:grid-cols-3">
          {guide.distances.map((row) => (
            <li
              key={row.house}
              className="rounded-2xl border border-[var(--uml-line)] px-3 py-2.5"
              data-bot={`provo-distance-${row.house}`}
              data-steps={row.stepsFromVivianPark ? 'yes' : 'no'}
              data-selected={house === row.house ? 'yes' : 'no'}
            >
              <p className="text-sm font-semibold">{row.name}</p>
              <p className="uml-num mt-0.5 text-xs text-[var(--uml-gold)]">
                {row.stepsFromVivianPark ? 'Steps from Vivian Park' : `${row.minutes} min`}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--uml-muted)]">{row.relation}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-5" aria-label="Fishing license" data-bot="provo-license">
        <h3 className="text-sm font-semibold">License</h3>
        <p className="mt-1 text-xs leading-relaxed text-[var(--uml-muted)]">{guide.license}</p>
        <a
          className="mt-1 inline-flex items-center gap-1 text-xs text-[var(--uml-gold)]"
          href={guide.licenseUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Utah Division of Wildlife Resources
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </section>

      <section className="mt-4" aria-label="Wading safety" data-bot="provo-safety">
        <h3 className="text-sm font-semibold">Wading safety</h3>
        <ul className="mt-1 space-y-1 text-xs leading-relaxed text-[var(--uml-muted)]">
          {guide.safety.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <section className="mt-5" aria-label="Outing checklist" data-bot="provo-outing-checklist">
        <h3 className="font-display text-2xl">Outing checklist</h3>
        <ul className="mt-3 space-y-2">
          {guide.checklist.map((item) => (
            <li key={item.id} className="rounded-2xl border border-[var(--uml-line)] px-3 py-2.5">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 shrink-0 accent-[var(--uml-gold)]"
                  checked={checked[item.id] === true}
                  data-bot={`provo-check-${item.id}`}
                  onChange={() =>
                    setChecked((current) => ({
                      ...current,
                      [item.id]: !current[item.id],
                    }))
                  }
                />
                <span>
                  <span className="block text-sm font-semibold">{item.label}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-[var(--uml-muted)]">{item.detail}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <div className="provo-actions mt-5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-bot="provo-copy-briefing"
          onClick={copyBriefing}
          className="inline-flex items-center gap-2 rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-4 py-2 text-xs font-semibold text-[var(--uml-gold-ink)]"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy river-day briefing
        </button>
        <p className="text-xs text-[var(--uml-muted)]" aria-live="polite">
          {copyNote || 'Checks stay on this screen. This page does not hold a date.'}
        </p>
      </div>

      <details className="mt-4" data-bot="provo-briefing-preview">
        <summary className="cursor-pointer text-xs text-[var(--uml-muted)]">River-day briefing</summary>
        <pre
          className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)]/40 p-3 text-xs leading-relaxed text-[var(--uml-ink)]"
          data-bot="provo-briefing-text"
        >
          {guide.plainText}
        </pre>
      </details>

      <ul className="mt-4 flex flex-wrap gap-3 text-xs" data-bot="provo-portals">
        {guide.portals.map((portal) => (
          <li key={portal.id}>
            <a className="text-[var(--uml-gold)]" href={portal.href} target="_blank" rel="noopener noreferrer">
              {portal.provider}
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs leading-relaxed text-[var(--uml-muted)]" data-bot="provo-disclaimer">
        {GUIDE_DISCLAIMER}
      </p>
    </section>
  );
}
