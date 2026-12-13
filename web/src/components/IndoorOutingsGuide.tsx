import * as React from 'react';
import type { HouseId } from '../lib/market/types';
import {
  OUTING_MOODS,
  OUTING_MOOD_LABEL,
  SUNDAY_HOURS_REMINDER,
  WEATHER_TRIGGERS,
  WEATHER_TRIGGER_LABEL,
  buildIndoorGuide,
  defaultTriggerForMonth,
  emptyIndoorPlan,
  loadIndoorPlan,
  normalizeIndoorHouse,
  resetIndoorPlan,
  saveIndoorPlan,
  scrubIndoorNote,
  toggleIndoorStar,
  type IndoorGuide,
  type IndoorPlan,
  type OutingMood,
  type WeatherTrigger,
} from '../lib/indoor-outings';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const GUIDE_CSS = `
[data-bot="indoor-outings-guide"] {
  color: var(--uml-ink);
  background:
    radial-gradient(88% 42% at 100% 0%, var(--uml-bg-glow), transparent 52%),
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 16%, transparent), transparent 200px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  border-radius: 28px;
  box-shadow: var(--uml-shadow);
  padding: 1.4rem 1.2rem 1.35rem;
}
[data-bot="indoor-outings-guide"] .indoor-kicker {
  margin: 0;
  font-size: 10px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--uml-gold);
}
[data-bot="indoor-outings-guide"] .indoor-title {
  margin: 0.35rem 0 0;
  font-family: var(--font-display), "Cormorant Garamond", ui-serif, Georgia, serif;
  font-weight: 500;
  font-size: clamp(2rem, 4vw, 3.1rem);
  line-height: 0.96;
  color: var(--uml-ink);
}
[data-bot="indoor-outings-guide"] .indoor-place {
  margin: 0.45rem 0 0;
  color: var(--uml-gold);
  font-size: 0.95rem;
}
[data-bot="indoor-outings-guide"] .indoor-copy,
[data-bot="indoor-outings-guide"] .indoor-muted {
  margin: 0.7rem 0 0;
  max-width: 44rem;
  color: var(--uml-muted);
  font-size: 0.95rem;
  line-height: 1.55;
}
[data-bot="indoor-outings-guide"] .indoor-home,
[data-bot="indoor-outings-guide"] .indoor-advisory {
  margin: 0.85rem 0 0;
  max-width: 44rem;
  color: var(--uml-ink);
  font-size: 0.95rem;
  line-height: 1.55;
}
[data-bot="indoor-outings-guide"] .indoor-rule {
  height: 1px;
  margin: 1.05rem 0 0.85rem;
  border: 0;
  background: linear-gradient(90deg, var(--uml-gold), transparent 80%);
}
[data-bot="indoor-outings-guide"] .indoor-label {
  margin: 0.85rem 0 0;
  font-size: 0.78rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--uml-muted);
}
[data-bot="indoor-outings-guide"] .indoor-pills,
[data-bot="indoor-outings-guide"] .indoor-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  align-items: center;
  margin-top: 0.45rem;
}
[data-bot="indoor-outings-guide"] button,
[data-bot="indoor-outings-guide"] textarea {
  font: inherit;
}
[data-bot="indoor-outings-guide"] button {
  min-height: 44px;
  border-radius: 999px;
  border: 1px solid var(--uml-line);
  background: transparent;
  color: var(--uml-ink);
  padding: 0.4rem 0.85rem;
  cursor: pointer;
}
[data-bot="indoor-outings-guide"] button[aria-pressed="true"] {
  background: var(--uml-gold);
  color: var(--uml-gold-ink);
  border-color: var(--uml-gold);
}
[data-bot="indoor-outings-guide"] .indoor-sunday-note,
[data-bot="indoor-outings-guide"] .indoor-sunday-badge {
  margin: 0.85rem 0 0;
  max-width: 44rem;
  line-height: 1.5;
  font-size: 0.92rem;
}
[data-bot="indoor-outings-guide"] .indoor-sunday-note {
  color: var(--uml-muted);
}
[data-bot="indoor-outings-guide"] .indoor-sunday-badge {
  color: var(--uml-ink);
  background: color-mix(in srgb, var(--uml-gold) 18%, transparent);
  border: 1px solid var(--uml-gold);
  border-radius: 16px;
  padding: 0.7rem 0.85rem;
}
[data-bot="indoor-outings-guide"] .indoor-chart {
  margin-top: 0.9rem;
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
  border-radius: 18px;
  padding: 0.75rem 0.8rem 0.55rem;
}
[data-bot="indoor-outings-guide"] .indoor-chart svg {
  display: block;
  width: 100%;
  height: auto;
}
[data-bot="indoor-outings-guide"] .indoor-caption {
  margin: 0.55rem 0 0;
  color: var(--uml-muted);
  font-size: 0.88rem;
  line-height: 1.45;
}
[data-bot="indoor-outings-guide"] .indoor-grid {
  display: grid;
  gap: 0.75rem;
  margin-top: 0.9rem;
}
[data-bot="indoor-outings-guide"] .indoor-card {
  background: var(--uml-surface-2);
  border: 1px solid var(--uml-line);
  border-radius: 18px;
  padding: 0.9rem 0.9rem 0.85rem;
}
[data-bot="indoor-outings-guide"] .indoor-card h3 {
  margin: 0.35rem 0 0;
  font-family: var(--font-display), "Cormorant Garamond", ui-serif, Georgia, serif;
  font-weight: 500;
  font-size: 1.45rem;
  color: var(--uml-ink);
}
[data-bot="indoor-outings-guide"] .indoor-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}
[data-bot="indoor-outings-guide"] .indoor-badge {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 0.1rem 0.6rem;
  border-radius: 999px;
  border: 1px solid var(--uml-line);
  font-size: 0.75rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
[data-bot="indoor-outings-guide"] .indoor-badge[data-corridor="valley"] {
  color: var(--uml-gold);
  border-color: color-mix(in srgb, var(--uml-gold) 55%, var(--uml-line));
}
[data-bot="indoor-outings-guide"] .indoor-badge[data-corridor="canyon_midway"] {
  color: var(--uml-glacier);
  border-color: color-mix(in srgb, var(--uml-glacier) 55%, var(--uml-line));
}
[data-bot="indoor-outings-guide"] .indoor-card p {
  margin: 0.45rem 0 0;
  color: var(--uml-ink);
  font-size: 0.92rem;
  line-height: 1.5;
}
[data-bot="indoor-outings-guide"] .indoor-card a {
  color: var(--uml-gold);
}
[data-bot="indoor-outings-guide"] .indoor-card .indoor-sunday-badge,
[data-bot="indoor-outings-guide"] .indoor-card .indoor-sunday-note {
  margin-top: 0.55rem;
}
[data-bot="indoor-outings-guide"] textarea {
  display: block;
  width: 100%;
  margin-top: 0.4rem;
  box-sizing: border-box;
  min-height: 88px;
  padding: 0.7rem 0.75rem;
  border-radius: 16px;
  border: 1px solid var(--uml-line);
  background: var(--uml-bg);
  color: var(--uml-ink);
  resize: vertical;
}
[data-bot="indoor-outings-guide"] .indoor-sheet {
  min-height: 140px;
}
[data-bot="indoor-outings-guide"] .indoor-status {
  min-height: 1.2rem;
  margin: 0.45rem 0 0;
  color: var(--uml-gold);
  font-size: 0.88rem;
}
[data-bot="indoor-outings-guide"] button:focus-visible,
[data-bot="indoor-outings-guide"] a:focus-visible,
[data-bot="indoor-outings-guide"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
@media (min-width: 800px) {
  [data-bot="indoor-outings-guide"] .indoor-grid {
    grid-template-columns: 1fr 1fr;
  }
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="indoor-outings-guide"] button {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="indoor-outings-guide"] *,
  [data-bot="indoor-outings-guide"] *::before,
  [data-bot="indoor-outings-guide"] *::after {
    transition: none !important;
    animation: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const BAND_SCALE = 60;
const BAND_X = 156;
const BAND_WIDTH = 176;

function barWidth(max: number): number {
  if (max <= 0) return 12;
  return Math.max(12, Math.min(BAND_WIDTH, Math.round((max / BAND_SCALE) * BAND_WIDTH)));
}

function DriveBandChart({ bands, titleId }: { bands: IndoorGuide['bands']; titleId: string }) {
  const rowHeight = 28;
  const height = 36 + bands.rows.length * rowHeight;
  const title = `Corridor drive-band summary. Valley indoor picks ${bands.valleyLabel}. Canyon and Midway indoor picks ${bands.canyonLabel}.`;
  return (
    <svg role="img" aria-labelledby={titleId} viewBox={`0 0 420 ${height}`} data-bot="indoor-drive-bands">
      <title id={titleId}>{title}</title>
      <rect x="0" y="0" width="10" height="10" fill="var(--uml-gold)" rx="2" />
      <text x="16" y="9" fill="var(--uml-ink)" fontSize="11">
        Valley
      </text>
      <rect x="72" y="0" width="10" height="10" fill="var(--uml-glacier)" rx="2" />
      <text x="88" y="9" fill="var(--uml-ink)" fontSize="11">
        Canyon / Midway
      </text>
      {bands.rows.map((row, index) => {
        const y = 28 + index * rowHeight;
        const width = barWidth(row.max);
        const fill = row.corridor === 'valley' ? 'var(--uml-gold)' : 'var(--uml-glacier)';
        return (
          <g key={row.id}>
            <text x="0" y={y + 12} fill="var(--uml-muted)" fontSize="11">
              {row.title}
            </text>
            <rect x={BAND_X} y={y} width={BAND_WIDTH} height="14" rx="7" fill="var(--uml-line)" />
            <rect x={BAND_X} y={y} width={width} height="14" rx="7" fill={fill} />
            <text x="414" y={y + 12} fill="var(--uml-ink)" fontSize="11" textAnchor="end">
              {row.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export type IndoorOutingsGuideProps = {
  house?: HouseId | 'together';
  month?: number;
};

export function IndoorOutingsGuide({ house = 'river', month }: IndoorOutingsGuideProps) {
  const stay = normalizeIndoorHouse(house);
  const titleId = React.useId();
  const bandTitleId = React.useId();
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const [trigger, setTrigger] = React.useState<WeatherTrigger>(() => defaultTriggerForMonth(month));
  const [mood, setMood] = React.useState<OutingMood>('all');
  const [isSunday, setSunday] = React.useState(false);
  const [plan, setPlan] = React.useState<IndoorPlan>(() => emptyIndoorPlan(stay));
  const [copyNote, setCopyNote] = React.useState('');
  const [seen, setSeen] = React.useState({ house: stay, month });

  if (seen.house !== stay || seen.month !== month) {
    setSeen({ house: stay, month });
    setTrigger(defaultTriggerForMonth(month));
    setMood('all');
    setSunday(false);
    setPlan(emptyIndoorPlan(stay));
    setCopyNote('');
  }

  React.useEffect(() => {
    setPlan(loadIndoorPlan(window.localStorage, stay));
  }, [stay]);

  React.useEffect(() => {
    if (!copyNote) return;
    const id = window.setTimeout(() => setCopyNote(''), 2400);
    return () => window.clearTimeout(id);
  }, [copyNote]);

  const guide = React.useMemo(
    () =>
      buildIndoorGuide({
        house: stay,
        month,
        trigger,
        mood,
        isSunday,
        starred: plan.starred,
        note: plan.note,
      }),
    [isSunday, month, mood, plan, stay, trigger],
  );

  function commit(next: IndoorPlan) {
    setPlan(next);
    saveIndoorPlan(window.localStorage, next);
  }

  function copySheet() {
    const text = guide.sheet;
    const node = sheetRef.current;
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) {
      node?.focus();
      node?.select();
      setCopyNote('Select the Plan B sheet in the box, then copy it.');
      return;
    }
    void clipboard.writeText(text).then(
      () => setCopyNote('Copied'),
      () => {
        node?.focus();
        node?.select();
        setCopyNote('Select the Plan B sheet in the box, then copy it.');
      },
    );
  }

  function resetShortlist() {
    setPlan(resetIndoorPlan(window.localStorage, stay));
    setCopyNote('Shortlist cleared');
  }

  return (
    <section
      data-bot="indoor-outings-guide"
      data-house={guide.house}
      data-trigger={guide.trigger}
      data-mood={guide.mood}
      data-sunday={guide.isSunday ? 'yes' : 'no'}
      data-themes="alpine-pine fresh-snow"
      aria-labelledby={titleId}
    >
      <style>{GUIDE_CSS}</style>
      <p className="indoor-kicker">Plan B outings</p>
      <h2 id={titleId} className="indoor-title">
        Rainy-day and shoulder-season indoor backup
      </h2>
      <p className="indoor-place" data-bot="indoor-house-label">
        {guide.houseLabel}
      </p>
      <p className="indoor-copy" data-bot="indoor-geography">
        {guide.geography}
      </p>
      <p className="indoor-home" data-bot="indoor-home-base">
        {guide.homeBase}
      </p>
      <p className="indoor-advisory" data-bot="indoor-advisory">
        {guide.advisory}
      </p>
      <p
        className={isSunday ? 'indoor-sunday-badge' : 'indoor-sunday-note'}
        data-bot={isSunday ? 'indoor-sunday-caution' : 'indoor-sunday-reminder'}
        role={isSunday ? 'status' : undefined}
      >
        {SUNDAY_HOURS_REMINDER}
      </p>

      <p className="indoor-label">Weather trigger</p>
      <div className="indoor-pills" role="group" aria-label="Weather trigger">
        {WEATHER_TRIGGERS.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`indoor-trigger-${id}`}
            aria-pressed={trigger === id}
            onClick={() => setTrigger(id)}
          >
            {WEATHER_TRIGGER_LABEL[id]}
          </button>
        ))}
      </div>

      <p className="indoor-label">Mood</p>
      <div className="indoor-pills" role="group" aria-label="Outing mood">
        {OUTING_MOODS.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`indoor-mood-${id}`}
            aria-pressed={mood === id}
            onClick={() => setMood(id)}
          >
            {OUTING_MOOD_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="indoor-pills">
        <button type="button" data-bot="indoor-sunday" aria-pressed={isSunday} onClick={() => setSunday((value) => !value)}>
          Sunday / arrival day
        </button>
      </div>

      <div className="indoor-chart">
        <DriveBandChart bands={guide.bands} titleId={bandTitleId} />
        <p className="indoor-caption" data-bot="indoor-band-caption">
          {guide.bands.caption}
        </p>
      </div>

      <div className="indoor-rule" />
      {guide.outings.length === 0 ? (
        <p className="indoor-copy">No indoor picks in this mood. Try another filter, or stay in.</p>
      ) : (
        <div className="indoor-grid">
          {guide.outings.map((outing) => {
            const saved = guide.starred.includes(outing.id);
            return (
              <article
                key={outing.id}
                className="indoor-card"
                data-bot={`indoor-outing-${outing.id}`}
                data-corridor={outing.corridor}
                data-sunday-lean={outing.sundayLean}
              >
                <div className="indoor-badges">
                  <span className="indoor-badge" data-corridor={outing.corridor}>
                    {outing.corridorLabel}
                  </span>
                  <span className="indoor-badge">{outing.area}</span>
                </div>
                <h3>{outing.name}</h3>
                <p data-bot="indoor-drive">{outing.driveLabel}</p>
                <p>{outing.familyAccess}</p>
                <p
                  className={isSunday ? 'indoor-sunday-badge' : 'indoor-sunday-note'}
                  data-bot="indoor-outing-sunday"
                >
                  {outing.sundayNote}
                </p>
                <p>
                  <a href={outing.mapsUrl} target="_blank" rel="noopener noreferrer" data-bot={`indoor-map-${outing.id}`}>
                    Map search for {outing.name}
                  </a>
                </p>
                <div className="indoor-actions">
                  <button
                    type="button"
                    data-bot={`indoor-star-${outing.id}`}
                    aria-pressed={saved}
                    onClick={() => commit({ ...plan, house: stay, starred: toggleIndoorStar(plan.starred, outing.id) })}
                  >
                    {saved ? 'On the Plan B list' : 'Save to Plan B'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <label className="indoor-label" htmlFor={`${titleId}-note`}>
        Group note
        <textarea
          id={`${titleId}-note`}
          data-bot="indoor-note"
          maxLength={240}
          value={plan.note}
          placeholder="Backup note for the group"
          onChange={(event) => commit({ ...plan, house: stay, note: scrubIndoorNote(event.target.value) })}
        />
      </label>

      <label className="indoor-label" htmlFor={`${titleId}-sheet`}>
        Group Rainy-Day Plan B Sheet
        <textarea
          id={`${titleId}-sheet`}
          className="indoor-sheet"
          data-bot="indoor-sheet"
          readOnly
          ref={sheetRef}
          value={guide.sheet}
          aria-label="Group Rainy-Day Plan B Sheet"
        />
      </label>

      <div className="indoor-actions">
        <button type="button" data-bot="indoor-copy" onClick={copySheet}>
          Copy Plan B Sheet
        </button>
        <button type="button" data-bot="indoor-reset" onClick={resetShortlist}>
          Reset Shortlist
        </button>
      </div>
      <p className="indoor-status" data-bot="indoor-copy-status" role="status">
        {copyNote}
      </p>
    </section>
  );
}
