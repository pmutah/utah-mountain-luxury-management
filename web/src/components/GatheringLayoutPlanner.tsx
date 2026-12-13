import * as React from 'react';

const { useEffect, useRef, useState } = React;
import { Copy } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  CAPTAIN_LIMIT,
  GATHERING_HOUSES,
  GATHERING_STYLE_LABEL,
  GATHERING_STYLES,
  NOTE_LIMIT,
  WEATHER_MODE_LABEL,
  WEATHER_MODES,
  ZONE_PURPOSE_LABEL,
  assignZone,
  capacityLine,
  createGatheringPlan,
  gatheringGuard,
  gatheringHouseLabel,
  gatheringHousesIn,
  gatheringParking,
  gatheringQuietClock,
  gatheringQuietSentence,
  gatheringSetting,
  gatheringSleeps,
  gatheringSheet,
  gatheringZones,
  isGatheringHouse,
  layoutRecommendation,
  loadGatheringPlan,
  resetGatheringPlan,
  saveGatheringPlan,
  setStyle,
  setWeather,
  weatherSummary,
  zoneStatus,
  zoneStatusLine,
} from '../lib/gathering-layout';
import type { GatheringHouse, GatheringPlan, GatheringZone, LayoutRecommendation, WeatherMode } from '../lib/gathering-layout';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const PLANNER_CSS = `
[data-bot="gathering-layout-planner"] {
  color: var(--uml-ink);
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 16%, transparent), transparent 180px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="gathering-layout-planner"] .gathering-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="gathering-layout-planner"] :is(button, input, select, textarea):focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="gathering-layout-planner"] button,
  [data-bot="gathering-layout-planner"] input,
  [data-bot="gathering-layout-planner"] textarea {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="gathering-layout-planner"] *,
  [data-bot="gathering-layout-planner"] *::before,
  [data-bot="gathering-layout-planner"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';

export type GatheringLayoutPlannerProps = {
  house?: HouseId | 'together';
};

function chipClass(on: boolean): string {
  if (on) {
    return `rounded-full bg-[var(--uml-gold)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--uml-gold-ink)] ${FOCUS}`;
  }
  return `rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)] ${FOCUS}`;
}

const fieldClass = `mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`;

function planRole(zoneId: string, recommendation: LayoutRecommendation | null): 'anchor' | 'overflow' | 'open' {
  if (recommendation?.anchor.id === zoneId) return 'anchor';
  if (recommendation?.support.id === zoneId) return 'overflow';
  return 'open';
}

export function GatheringLayoutPlanner({ house }: GatheringLayoutPlannerProps) {
  const controlled = isGatheringHouse(house);
  const [picked, setPicked] = useState<GatheringHouse>(isGatheringHouse(house) ? house : 'river');
  const active: GatheringHouse = isGatheringHouse(house) ? house : picked;
  const [plan, setPlan] = useState<GatheringPlan>(() => createGatheringPlan({ house: active }));
  const [readyHouse, setReadyHouse] = useState<GatheringHouse | null>(null);
  const [notice, setNotice] = useState('');
  const sheetRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setPlan(loadGatheringPlan(window.localStorage, active));
    setReadyHouse(active);
  }, [active]);

  useEffect(() => {
    if (readyHouse !== active || plan.house !== active) return;
    saveGatheringPlan(window.localStorage, plan);
  }, [active, plan, readyHouse]);

  const shown = plan.house === active ? plan : createGatheringPlan({ house: active });
  const zones = gatheringZones(shown.house);
  const recommendation = layoutRecommendation(shown);
  const sheet = gatheringSheet(shown);
  const setting = gatheringSetting(shown.house);

  function commit(next: GatheringPlan) {
    setPlan(next);
    setNotice('');
  }

  function chooseHouse(next: GatheringHouse) {
    if (controlled) return;
    setPicked(next);
    setNotice('');
  }

  async function copySheet() {
    const node = sheetRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(sheet);
      setNotice('Copied. Paste it into the family text or send it to Nora.');
    } catch {
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The sheet is selected in the box.');
    }
  }

  function resetPlan() {
    setPlan(resetGatheringPlan(window.localStorage, active));
    setNotice('Layout reset.');
  }

  return (
    <section
      data-bot="gathering-layout-planner"
      data-themes="alpine-pine fresh-snow"
      data-house={shown.house}
      data-controlled={controlled ? 'yes' : 'no'}
      data-weather={shown.weather}
      data-style={shown.style}
      data-sleeps={gatheringSleeps(shown.house)}
      className="rounded-[28px] p-5 text-[var(--uml-ink)] sm:p-7"
      aria-labelledby="gathering-layout-title"
    >
      <style>{PLANNER_CSS}</style>
      <p className="uml-kicker">Gathering layout</p>
      <h2 id="gathering-layout-title" className="mt-2 font-display text-4xl text-[var(--uml-ink)]">
        Reunion, wedding, and group zones
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
        Place the group in the rooms and grounds this house already publishes. A change in the weather moves an outdoor
        zone indoors. Quiet hours still hold.
      </p>
      {shown.house === 'together' ? (
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="gathering-layout-compound">
          Anchor the gathering at one house and keep the overflow gathering at the other.
        </p>
      ) : null}
      <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="gathering-layout-house">
        {gatheringHouseLabel(shown.house)}
      </p>
      <p className="uml-num mt-1 text-sm text-[var(--uml-gold)]" data-bot="gathering-layout-capacity">
        {capacityLine(shown.house)}
      </p>
      {setting ? (
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="gathering-layout-setting">
          {setting}
        </p>
      ) : null}
      {recommendation ? (
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="gathering-layout-recommendation">
          {recommendation.sentence}
        </p>
      ) : null}
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="gathering-layout-weather-summary">
        {weatherSummary(shown)}
      </p>
      <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="gathering-layout-quiet">
        Quiet hours: {gatheringQuietClock(shown.house)}
      </p>
      <p className="mt-1 text-sm text-[var(--uml-muted)]" data-bot="gathering-layout-quiet-sentence">
        {gatheringQuietSentence(shown.house)}
      </p>
      <p className="gathering-well mt-4 rounded-2xl px-4 py-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="gathering-layout-ask-nora">
        {gatheringGuard(shown.house)}
      </p>
      <ul className="mt-4 grid gap-1 text-sm text-[var(--uml-muted)]" data-bot="gathering-layout-parking">
        {gatheringParking(shown.house).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>

      {controlled ? null : (
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
          {GATHERING_HOUSES.map((id) => (
            <button
              key={id}
              type="button"
              data-bot={`gathering-house-${id}`}
              aria-pressed={active === id}
              onClick={() => chooseHouse(id)}
              className={chipClass(active === id)}
            >
              {gatheringHouseLabel(id)}
            </button>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Weather">
        {WEATHER_MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            data-bot={`gathering-weather-${mode}`}
            aria-pressed={shown.weather === mode}
            onClick={() => commit(setWeather(shown, mode))}
            className={chipClass(shown.weather === mode)}
          >
            {WEATHER_MODE_LABEL[mode]}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Gathering style">
        {GATHERING_STYLES.map((style) => (
          <button
            key={style}
            type="button"
            data-bot={`gathering-style-${style}`}
            aria-pressed={shown.style === style}
            onClick={() => commit(setStyle(shown, style))}
            className={chipClass(shown.style === style)}
          >
            {GATHERING_STYLE_LABEL[style]}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-5">
        {gatheringHousesIn(shown.house).map((id) => (
          <div key={id} data-bot={`gathering-house-zones-${id}`}>
            {shown.house === 'together' ? (
              <h3 className="font-display text-2xl text-[var(--uml-ink)]">{gatheringHouseLabel(id)}</h3>
            ) : null}
            <div className="mt-3 grid gap-4">
              {zones
                .filter((zone) => zone.house === id)
                .map((zone) => (
                  <ZoneCard
                    key={zone.id}
                    zone={zone}
                    zones={zones}
                    weather={shown.weather}
                    role={planRole(zone.id, recommendation)}
                    captain={shown.assignments[zone.id]?.captain ?? ''}
                    note={shown.assignments[zone.id]?.note ?? ''}
                    onCaptain={(value) => commit(assignZone(shown, zone.id, { captain: value }))}
                    onNote={(value) => commit(assignZone(shown, zone.id, { note: value }))}
                  />
                ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          data-bot="gathering-layout-copy"
          onClick={() => void copySheet()}
          className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)] ${FOCUS}`}
        >
          <Copy className="h-4 w-4" aria-hidden />
          Copy gathering sheet
        </button>
        <button
          type="button"
          data-bot="gathering-layout-reset"
          onClick={resetPlan}
          className={`inline-flex min-h-11 items-center rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`}
        >
          Reset layout
        </button>
      </div>
      {notice ? (
        <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="gathering-layout-copy-status" aria-live="polite">
          {notice}
        </p>
      ) : null}

      <h3 className="mt-6 font-display text-2xl text-[var(--uml-ink)]">Gathering and quiet-hours coordination sheet</h3>
      <textarea
        ref={sheetRef}
        readOnly
        value={sheet}
        rows={16}
        aria-label="Gathering and quiet-hours coordination sheet"
        data-bot="gathering-layout-sheet"
        className={`mt-3 max-h-96 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 text-xs leading-relaxed text-[var(--uml-ink)] ${FOCUS}`}
      />
    </section>
  );
}

function ZoneCard({
  zone,
  zones,
  weather,
  role,
  captain,
  note,
  onCaptain,
  onNote,
}: {
  zone: GatheringZone;
  zones: readonly GatheringZone[];
  weather: WeatherMode;
  role: 'anchor' | 'overflow' | 'open';
  captain: string;
  note: string;
  onCaptain: (value: string) => void;
  onNote: (value: string) => void;
}) {
  const roleLabel = role === 'anchor' ? 'Anchor for this plan' : role === 'overflow' ? 'Overflow for this plan' : '';
  return (
    <article
      className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4"
      data-bot={`gathering-zone-${zone.id}`}
      data-house={zone.house}
      data-placement={zone.placement}
      data-status={zoneStatus(zone, weather)}
      data-plan-role={role}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold)]">{ZONE_PURPOSE_LABEL[zone.purpose]}</p>
      <h3 className="mt-1 font-display text-2xl text-[var(--uml-ink)]">{zone.title}</h3>
      {roleLabel ? <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[var(--uml-muted)]">{roleLabel}</p> : null}
      <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot={`gathering-zone-status-${zone.id}`}>
        {zoneStatusLine(zone, weather, zones)}
      </p>
      <ul className="mt-3 grid gap-1 text-sm text-[var(--uml-muted)]" data-bot={`gathering-zone-published-${zone.id}`}>
        {zone.published.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {zone.quietBoundary ? (
        <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot={`gathering-zone-quiet-${zone.id}`}>
          {zone.quietBoundary}
        </p>
      ) : null}
      <label
        className="mt-3 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]"
        htmlFor={`gathering-captain-${zone.id}`}
      >
        Group captain
        <input
          id={`gathering-captain-${zone.id}`}
          data-bot={`gathering-captain-${zone.id}`}
          className={fieldClass}
          type="text"
          maxLength={CAPTAIN_LIMIT}
          autoComplete="off"
          value={captain}
          placeholder="Group captain"
          onChange={(event) => onCaptain(event.target.value)}
        />
      </label>
      <label
        className="mt-3 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]"
        htmlFor={`gathering-note-${zone.id}`}
      >
        Zone note
        <textarea
          id={`gathering-note-${zone.id}`}
          data-bot={`gathering-note-${zone.id}`}
          className={fieldClass}
          maxLength={NOTE_LIMIT}
          rows={2}
          value={note}
          placeholder="Note for this zone"
          onChange={(event) => onNote(event.target.value)}
        />
      </label>
    </article>
  );
}
