import * as React from 'react';
import type { HouseId } from '../lib/market/types';
import {
  COOLER_LABEL,
  DIETARY_CHART_LABEL,
  DIETARY_LABEL,
  DIETARY_SHORT,
  DIETARY_TAGS,
  KITCHEN_HOUSE_LABEL,
  KITCHEN_HOUSES,
  LABEL_LIMIT,
  NOTE_LIMIT,
  addHousehold,
  assignCooler,
  boardSummary,
  createKitchenBoard,
  isKitchenHouse,
  kitchenSheet,
  loadKitchenBoard,
  prepLayout,
  removeHousehold,
  resetKitchenBoard,
  saveKitchenBoard,
  setCoolerPacked,
  sleepCap,
} from '../lib/kitchen-allergy-board';
import type {
  CoolerStation,
  DietaryTag,
  KitchenBoard,
  KitchenHouse,
  TallyRow,
} from '../lib/kitchen-allergy-board';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const BOARD_CSS = `
[data-bot="kitchen-allergy-board"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 42% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 14%, transparent), transparent 200px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  border-radius: 28px;
  box-shadow: var(--uml-shadow);
  padding: 1.35rem 1.25rem 1.5rem;
}
[data-bot="kitchen-allergy-board"] * {
  box-sizing: border-box;
}
[data-bot="kitchen-allergy-board"] :is(button, input, textarea):focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
[data-bot="kitchen-allergy-board"] .kitchen-kicker {
  margin: 0;
  font-size: 0.68rem;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--uml-gold);
}
[data-bot="kitchen-allergy-board"] .kitchen-title {
  margin: 0.35rem 0 0;
  font-family: var(--font-display), "Cormorant Garamond", ui-serif, Georgia, serif;
  font-weight: 500;
  font-size: clamp(2rem, 4vw, 3.1rem);
  line-height: 0.95;
  color: var(--uml-ink);
}
[data-bot="kitchen-allergy-board"] .kitchen-lead,
[data-bot="kitchen-allergy-board"] .kitchen-copy {
  margin: 0.7rem 0 0;
  max-width: 44rem;
  color: var(--uml-muted);
  font-size: 0.95rem;
  line-height: 1.55;
}
[data-bot="kitchen-allergy-board"] .kitchen-rule {
  height: 1px;
  margin: 1.1rem 0;
  border: 0;
  background: linear-gradient(90deg, var(--uml-gold), transparent 82%);
}
[data-bot="kitchen-allergy-board"] .kitchen-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(10.5rem, 1fr));
  gap: 0.7rem;
}
[data-bot="kitchen-allergy-board"] .kitchen-stat,
[data-bot="kitchen-allergy-board"] .kitchen-card,
[data-bot="kitchen-allergy-board"] .kitchen-zone,
[data-bot="kitchen-allergy-board"] .kitchen-row {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
  border-radius: 18px;
}
[data-bot="kitchen-allergy-board"] .kitchen-stat {
  padding: 0.8rem 0.9rem 0.85rem;
}
[data-bot="kitchen-allergy-board"] .kitchen-stat-label,
[data-bot="kitchen-allergy-board"] .kitchen-legend {
  margin: 0;
  color: var(--uml-muted);
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
[data-bot="kitchen-allergy-board"] .kitchen-stat-value {
  margin: 0.3rem 0 0;
  color: var(--uml-ink);
  font-size: 1.45rem;
  font-variant-numeric: tabular-nums;
}
[data-bot="kitchen-allergy-board"] .kitchen-stat-detail {
  margin: 0.25rem 0 0;
  color: var(--uml-muted);
  font-size: 0.8rem;
  line-height: 1.4;
}
[data-bot="kitchen-allergy-board"][data-over="yes"] [data-bot="kitchen-stat-heads"] .kitchen-stat-value,
[data-bot="kitchen-allergy-board"][data-over="yes"] [data-bot="kitchen-stat-heads"] .kitchen-stat-detail {
  color: var(--uml-gold);
}
[data-bot="kitchen-allergy-board"] .kitchen-chart {
  display: block;
  width: 100%;
  margin-top: 0.8rem;
}
[data-bot="kitchen-allergy-board"] .kitchen-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem;
  align-items: center;
  margin-top: 0.45rem;
  text-transform: none;
  letter-spacing: 0;
  font-size: 0.8rem;
}
[data-bot="kitchen-allergy-board"] .kitchen-swatch {
  display: inline-block;
  width: 0.7rem;
  height: 0.7rem;
  margin-right: 0.35rem;
  border-radius: 2px;
  vertical-align: -1px;
}
[data-bot="kitchen-allergy-board"] .kitchen-swatch-gold { background: var(--uml-gold); }
[data-bot="kitchen-allergy-board"] .kitchen-swatch-glacier { background: var(--uml-glacier); }
[data-bot="kitchen-allergy-board"] .kitchen-heading {
  margin: 0;
  font-family: var(--font-display), "Cormorant Garamond", ui-serif, Georgia, serif;
  font-size: 1.7rem;
  font-weight: 500;
  color: var(--uml-ink);
}
[data-bot="kitchen-allergy-board"] .kitchen-heading-follow {
  margin-top: 1.25rem;
}
[data-bot="kitchen-allergy-board"] .kitchen-sheet {
  margin-top: 0.75rem;
}
[data-bot="kitchen-allergy-board"] .kitchen-card,
[data-bot="kitchen-allergy-board"] .kitchen-zone,
[data-bot="kitchen-allergy-board"] .kitchen-row {
  margin-top: 0.75rem;
  padding: 0.9rem 1rem;
}
[data-bot="kitchen-allergy-board"] .kitchen-zone h4,
[data-bot="kitchen-allergy-board"] .kitchen-row h4 {
  margin: 0;
  font-size: 1rem;
  color: var(--uml-ink);
}
[data-bot="kitchen-allergy-board"] .kitchen-notice {
  margin: 0.9rem 0 0;
  padding: 0.85rem 1rem;
  border: 1px solid var(--uml-line);
  border-left: 3px solid var(--uml-gold);
  border-radius: 16px;
  background: color-mix(in srgb, var(--uml-glacier) 10%, var(--uml-bg));
  color: var(--uml-ink);
  font-size: 0.92rem;
  line-height: 1.55;
}
[data-bot="kitchen-allergy-board"] .kitchen-form,
[data-bot="kitchen-allergy-board"] .kitchen-coolers {
  display: grid;
  gap: 0.75rem;
  margin-top: 0.75rem;
}
[data-bot="kitchen-allergy-board"] label,
[data-bot="kitchen-allergy-board"] .kitchen-field-label {
  display: block;
  color: var(--uml-muted);
  font-size: 0.75rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
[data-bot="kitchen-allergy-board"] input,
[data-bot="kitchen-allergy-board"] textarea {
  width: 100%;
  margin-top: 0.3rem;
  padding: 0.65rem 0.75rem;
  border: 1px solid var(--uml-line);
  border-radius: 14px;
  background: var(--uml-surface-input);
  color: var(--uml-ink);
  font: inherit;
  font-size: 0.95rem;
}
[data-bot="kitchen-allergy-board"] textarea {
  min-height: 11rem;
  resize: vertical;
}
[data-bot="kitchen-allergy-board"] .kitchen-chips,
[data-bot="kitchen-allergy-board"] .kitchen-houses,
[data-bot="kitchen-allergy-board"] .kitchen-actions,
[data-bot="kitchen-allergy-board"] .kitchen-row-top {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  align-items: center;
}
[data-bot="kitchen-allergy-board"] .kitchen-houses,
[data-bot="kitchen-allergy-board"] .kitchen-actions {
  margin-top: 0.85rem;
}
[data-bot="kitchen-allergy-board"] button {
  border-radius: 999px;
  padding: 0.45rem 0.85rem;
  font: inherit;
  font-size: 0.78rem;
  letter-spacing: 0.04em;
  cursor: pointer;
}
[data-bot="kitchen-allergy-board"] .kitchen-primary {
  background: var(--uml-gold);
  color: var(--uml-gold-ink);
  border: 1px solid var(--uml-gold);
}
[data-bot="kitchen-allergy-board"] .kitchen-ghost,
[data-bot="kitchen-allergy-board"] .kitchen-chip,
[data-bot="kitchen-allergy-board"] .kitchen-house,
[data-bot="kitchen-allergy-board"] .kitchen-pack {
  background: transparent;
  color: var(--uml-muted);
  border: 1px solid var(--uml-line);
}
[data-bot="kitchen-allergy-board"] .kitchen-chip[aria-pressed="true"],
[data-bot="kitchen-allergy-board"] .kitchen-house[aria-pressed="true"] {
  background: var(--uml-gold);
  color: var(--uml-gold-ink);
  border-color: var(--uml-gold);
}
[data-bot="kitchen-allergy-board"] .kitchen-pack[aria-pressed="true"] {
  background: color-mix(in srgb, var(--uml-glacier) 28%, var(--uml-card));
  color: var(--uml-ink);
  border-color: var(--uml-glacier);
}
[data-bot="kitchen-allergy-board"] .kitchen-row-top {
  justify-content: space-between;
}
[data-bot="kitchen-allergy-board"] .kitchen-tags {
  margin: 0.4rem 0 0;
  color: var(--uml-ink);
  font-size: 0.9rem;
}
[data-bot="kitchen-allergy-board"] .kitchen-status {
  min-height: 1.2rem;
  margin: 0.7rem 0 0;
  color: var(--uml-glacier);
  font-size: 0.9rem;
}
[data-bot="kitchen-allergy-board"] .kitchen-grid-2 {
  display: grid;
  gap: 0.75rem;
}
@media (min-width: 720px) {
  [data-bot="kitchen-allergy-board"] .kitchen-grid-2,
  [data-bot="kitchen-allergy-board"] .kitchen-coolers {
    grid-template-columns: 1fr 1fr;
  }
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="kitchen-allergy-board"] button,
  [data-bot="kitchen-allergy-board"] input,
  [data-bot="kitchen-allergy-board"] textarea {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="kitchen-allergy-board"] *,
  [data-bot="kitchen-allergy-board"] *::before,
  [data-bot="kitchen-allergy-board"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

export type KitchenAllergyBoardProps = {
  house?: HouseId | 'together';
};

type Draft = {
  label: string;
  headcount: string;
  tags: DietaryTag[];
  prepNote: string;
};

function emptyDraft(): Draft {
  return { label: '', headcount: '1', tags: [], prepNote: '' };
}

function DietaryChart({ tally }: { tally: readonly TallyRow[] }) {
  const width = 720;
  const height = 200;
  const padX = 8;
  const padTop = 12;
  const padBottom = 32;
  const plotH = height - padTop - padBottom;
  const groupW = (width - padX * 2) / Math.max(1, tally.length);
  const max = Math.max(1, ...tally.map((row) => Math.max(row.households, row.heads)));
  const baseline = padTop + plotH;
  const barW = Math.min(16, groupW * 0.28);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="kitchen-chart"
      role="img"
      aria-label={DIETARY_CHART_LABEL}
      data-bot="kitchen-allergy-chart"
    >
      <title>{DIETARY_CHART_LABEL}</title>
      <line x1={padX} y1={baseline} x2={width - padX} y2={baseline} stroke="var(--uml-line)" />
      {tally.map((row, index) => {
        const groupX = padX + index * groupW;
        const goldH = (row.households / max) * plotH;
        const glacierH = (row.heads / max) * plotH;
        const goldX = groupX + groupW / 2 - barW - 2;
        const glacierX = groupX + groupW / 2 + 2;
        return (
          <g key={row.tag} data-bot="kitchen-allergy-bar" data-tag={row.tag} data-households={row.households} data-heads={row.heads}>
            <rect x={goldX} y={baseline - goldH} width={barW} height={goldH} rx={2} fill="var(--uml-gold)">
              <title>{`${row.label}: ${row.households} households`}</title>
            </rect>
            <rect x={glacierX} y={baseline - glacierH} width={barW} height={glacierH} rx={2} fill="var(--uml-glacier)">
              <title>{`${row.label}: ${row.heads} heads`}</title>
            </rect>
            <text x={groupX + groupW / 2} y={height - 10} textAnchor="middle" fontSize="10" fill="var(--uml-muted)">
              {DIETARY_SHORT[row.tag]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function KitchenAllergyBoard({ house }: KitchenAllergyBoardProps) {
  const controlled = isKitchenHouse(house);
  const [picked, setPicked] = React.useState<KitchenHouse>(isKitchenHouse(house) ? house : 'river');
  const active: KitchenHouse = isKitchenHouse(house) ? house : picked;
  const [board, setBoard] = React.useState<KitchenBoard>(() => createKitchenBoard({ house: active }));
  const [ready, setReady] = React.useState<KitchenHouse | null>(null);
  const [draft, setDraft] = React.useState<Draft>(emptyDraft);
  const [notice, setNotice] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    try {
      setBoard(loadKitchenBoard(window.localStorage, active));
    } catch {
      setBoard(createKitchenBoard({ house: active }));
    }
    setReady(active);
    setDraft(emptyDraft());
  }, [active]);

  React.useEffect(() => {
    if (ready !== active || board.house !== active) return;
    saveKitchenBoard(window.localStorage, board);
  }, [active, board, ready]);

  const shown = board.house === active ? board : createKitchenBoard({ house: active });
  const summary = boardSummary(shown);
  const layout = prepLayout(shown.house);
  const sheet = kitchenSheet(shown);
  const cap = sleepCap(shown.house);

  function chooseHouse(next: KitchenHouse) {
    if (controlled) return;
    setPicked(next);
    setNotice('');
  }

  function toggleTag(tag: DietaryTag) {
    setDraft((current) => {
      const has = current.tags.includes(tag);
      return {
        ...current,
        tags: has ? current.tags.filter((item) => item !== tag) : [...current.tags, tag],
      };
    });
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = addHousehold(shown, {
      label: draft.label,
      headcount: draft.headcount,
      tags: draft.tags,
      prepNote: draft.prepNote,
    });
    if (next.households.length === shown.households.length) {
      setNotice('Add a household name that can stay on the sheet.');
      return;
    }
    setBoard(next);
    setDraft(emptyDraft());
    setNotice('');
  }

  function removeGroup(id: string) {
    setBoard(removeHousehold(shown, id));
    setNotice('');
  }

  function onCaptain(station: CoolerStation, captain: string) {
    setBoard(assignCooler(shown, station, captain));
  }

  function onPacked(station: CoolerStation) {
    const row = shown.coolers.find((item) => item.station === station);
    setBoard(setCoolerPacked(shown, station, !(row?.packed ?? false)));
  }

  async function copySheet() {
    const node = sheetRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(sheet);
      setNotice('Copied the kitchen and allergy sheet.');
    } catch {
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The sheet is selected in the box.');
    }
  }

  function resetBoard() {
    setBoard(resetKitchenBoard(window.localStorage, active));
    setDraft(emptyDraft());
    setNotice('Board reset.');
  }

  return (
    <section
      data-bot="kitchen-allergy-board"
      data-themes="alpine-pine fresh-snow"
      data-house={shown.house}
      data-controlled={controlled ? 'yes' : 'no'}
      data-sleeps={summary.cap}
      data-households={summary.households}
      data-heads={summary.heads}
      data-flags={summary.activeFlags}
      data-cooler-claimed={summary.coolerClaimed}
      data-cooler-packed={summary.coolerPacked}
      data-mode={layout.mode}
      data-over={summary.overCap ? 'yes' : 'no'}
      aria-labelledby="kitchen-allergy-title"
    >
      <style>{BOARD_CSS}</style>
      <p className="kitchen-kicker">In-stay kitchen</p>
      <h2 id="kitchen-allergy-title" className="kitchen-title">
        Kitchen, allergy, and cooler split
      </h2>
      <p className="kitchen-lead">
        Log each family&rsquo;s dietary flags, give strict prep its own counter, and split the coolers before the first morning.
      </p>
      <p className="kitchen-copy" data-bot="kitchen-allergy-house">
        {layout.label}
      </p>
      {controlled ? null : (
        <div className="kitchen-houses" role="group" aria-label="Choose a house">
          {KITCHEN_HOUSES.map((id) => (
            <button
              key={id}
              type="button"
              className="kitchen-house"
              data-bot={`kitchen-house-${id}`}
              aria-pressed={id === active}
              onClick={() => chooseHouse(id)}
            >
              {KITCHEN_HOUSE_LABEL[id]}
            </button>
          ))}
        </div>
      )}

      <hr className="kitchen-rule" />

      <div className="kitchen-stats" data-bot="kitchen-allergy-summary">
        <article className="kitchen-stat" data-bot="kitchen-stat-households">
          <p className="kitchen-stat-label">Households logged</p>
          <p className="kitchen-stat-value">{summary.households}</p>
        </article>
        <article className="kitchen-stat" data-bot="kitchen-stat-heads">
          <p className="kitchen-stat-label">Headcount vs published sleep cap</p>
          <p className="kitchen-stat-value">
            {summary.heads} of {summary.cap}
          </p>
          <p className="kitchen-stat-detail">
            {summary.overCap ? 'Above the published sleep cap' : 'Within the published sleep cap'}
          </p>
        </article>
        <article className="kitchen-stat" data-bot="kitchen-stat-flags">
          <p className="kitchen-stat-label">Active dietary flags</p>
          <p className="kitchen-stat-value">{summary.activeFlags}</p>
        </article>
        <article className="kitchen-stat" data-bot="kitchen-stat-coolers">
          <p className="kitchen-stat-label">Cooler zones claimed</p>
          <p className="kitchen-stat-value">
            {summary.coolerClaimed} of {summary.coolerStations}
          </p>
          <p className="kitchen-stat-detail">{summary.coolerPacked} packed</p>
        </article>
      </div>

      <DietaryChart tally={summary.tally} />
      <p className="kitchen-legend">
        <span>
          <span className="kitchen-swatch kitchen-swatch-gold" />
          Households
        </span>
        <span>
          <span className="kitchen-swatch kitchen-swatch-glacier" />
          Heads
        </span>
      </p>

      <hr className="kitchen-rule" />

      <h3 className="kitchen-heading">Add a household</h3>
      <form className="kitchen-form" data-bot="kitchen-household-form" onSubmit={onAdd} aria-label="Add a household">
        <div className="kitchen-grid-2">
          <label>
            Label
            <input
              data-bot="kitchen-household-label"
              value={draft.label}
              maxLength={LABEL_LIMIT}
              autoComplete="off"
              onChange={(event) => setDraft((current) => ({ ...current, label: event.target.value }))}
            />
          </label>
          <label>
            Headcount
            <input
              data-bot="kitchen-household-heads"
              type="number"
              min={1}
              max={cap}
              inputMode="numeric"
              value={draft.headcount}
              onChange={(event) => setDraft((current) => ({ ...current, headcount: event.target.value }))}
            />
          </label>
        </div>
        <fieldset className="kitchen-card">
          <legend className="kitchen-field-label">Dietary tags</legend>
          <div className="kitchen-chips">
            {DIETARY_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                className="kitchen-chip"
                data-bot={`kitchen-tag-${tag}`}
                aria-pressed={draft.tags.includes(tag)}
                onClick={() => toggleTag(tag)}
              >
                {DIETARY_LABEL[tag]}
              </button>
            ))}
          </div>
        </fieldset>
        <label>
          Prep note
          <textarea
            data-bot="kitchen-household-note"
            maxLength={NOTE_LIMIT}
            value={draft.prepNote}
            onChange={(event) => setDraft((current) => ({ ...current, prepNote: event.target.value }))}
          />
        </label>
        <div>
          <button type="submit" className="kitchen-primary" data-bot="kitchen-household-add">
            Add household
          </button>
        </div>
      </form>

      <h3 className="kitchen-heading kitchen-heading-follow">Households</h3>
      {shown.households.length === 0 ? (
        <p className="kitchen-copy" data-bot="kitchen-household-empty">
          No households yet. Add a family group to start the allergy and cooler sheet.
        </p>
      ) : (
        shown.households.map((row) => (
          <article key={row.id} className="kitchen-row" data-bot="kitchen-household" data-id={row.id} data-heads={row.headcount}>
            <div className="kitchen-row-top">
              <h4>{row.label}</h4>
              <button
                type="button"
                className="kitchen-ghost"
                data-bot="kitchen-household-remove"
                aria-label={`Remove ${row.label}`}
                onClick={() => removeGroup(row.id)}
              >
                Remove
              </button>
            </div>
            <p className="kitchen-tags">
              {row.headcount} · {row.tags.length === 0 ? 'No dietary flags' : row.tags.map((tag) => DIETARY_LABEL[tag]).join(', ')}
            </p>
            {row.prepNote ? <p className="kitchen-copy">{row.prepNote}</p> : null}
          </article>
        ))
      )}

      <hr className="kitchen-rule" />

      <section data-bot="kitchen-allergy-prep" data-mode={layout.mode} aria-label="Kitchen prep zones">
        <h3 className="kitchen-heading">Kitchen prep zones</h3>
        <p className="kitchen-copy" data-bot="kitchen-allergy-layout">
          {layout.summary}
        </p>
        {layout.zones.map((zone) => (
          <article key={zone.id} className="kitchen-zone" data-bot="kitchen-prep-zone" data-zone={zone.id}>
            <h4>{zone.name}</h4>
            <p className="kitchen-copy">{zone.guidance}</p>
          </article>
        ))}
        <p className="kitchen-notice" data-bot="kitchen-allergy-notice" role="note">
          {layout.notice}
        </p>
      </section>

      <hr className="kitchen-rule" />

      <h3 className="kitchen-heading">Cooler and shared pantry</h3>
      <p className="kitchen-copy">Assign a family or captain to each zone, then mark it packed when the bin is closed.</p>
      <div className="kitchen-coolers" data-bot="kitchen-cooler-board">
        {shown.coolers.map((row) => (
          <article key={row.station} className="kitchen-zone" data-bot="kitchen-cooler" data-station={row.station} data-packed={row.packed ? 'yes' : 'no'}>
            <h4>{COOLER_LABEL[row.station]}</h4>
            <label>
              Captain
              <input
                data-bot="kitchen-cooler-captain"
                value={row.captain}
                autoComplete="off"
                maxLength={LABEL_LIMIT}
                onChange={(event) => onCaptain(row.station, event.target.value)}
              />
            </label>
            <div className="kitchen-actions">
              <button
                type="button"
                className="kitchen-pack"
                data-bot="kitchen-cooler-packed"
                aria-pressed={row.packed}
                onClick={() => onPacked(row.station)}
              >
                {row.packed ? 'Packed' : 'Mark packed'}
              </button>
            </div>
          </article>
        ))}
      </div>

      <hr className="kitchen-rule" />

      <h3 className="kitchen-heading">Group kitchen sheet</h3>
      <textarea
        ref={sheetRef}
        readOnly
        aria-readonly="true"
        className="kitchen-sheet"
        data-bot="kitchen-allergy-sheet"
        aria-label="Group kitchen, allergy, and cooler sheet"
        value={sheet}
      />
      <div className="kitchen-actions">
        <button type="button" className="kitchen-primary" data-bot="kitchen-allergy-copy" onClick={() => void copySheet()}>
          Copy Kitchen & Allergy Sheet
        </button>
        <button type="button" className="kitchen-ghost" data-bot="kitchen-allergy-reset" onClick={resetBoard}>
          Reset
        </button>
      </div>
      <p className="kitchen-status" role="status" data-bot="kitchen-allergy-status">
        {notice}
      </p>
    </section>
  );
}
