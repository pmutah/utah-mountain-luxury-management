import * as React from 'react';
import { Binoculars, Copy, RotateCcw } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  CATEGORY_LABEL,
  NATURE_CATEGORIES,
  NATURE_HOUSES,
  NATURE_HOUSE_LABEL,
  NATURE_SEASONS,
  SEASON_LABEL,
  buildFieldNotes,
  emptyNatureLog,
  filterSightings,
  isNatureHouse,
  loadNatureLog,
  natureSeasonForMonth,
  resetNatureLog,
  saveNatureLog,
  toggleNatureSighting,
  type FieldNotes,
  type NatureHouse,
  type NatureLog,
  type NatureSeason,
} from '../lib/canyon-nature';

/**
 * Alpine Pine reads the tokens on :root.
 * Fresh Snow reads the same tokens on html[data-theme="snow"].
 * Motion stays off when the guest asks for less of it.
 */
const GUIDE_CSS = `
[data-bot="canyon-nature-guide"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
html[data-theme="snow"] [data-bot="canyon-nature-guide"] {
  color: var(--uml-ink);
  background: var(--uml-card);
}
:root:not([data-theme="snow"]) [data-bot="canyon-nature-guide"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
}
[data-bot="canyon-nature-guide"] .canyon-nature-well {
  background: var(--uml-surface-2);
  border: 1px solid var(--uml-line);
}
[data-bot="canyon-nature-guide"] a:focus-visible,
[data-bot="canyon-nature-guide"] button:focus-visible,
[data-bot="canyon-nature-guide"] input:focus-visible,
[data-bot="canyon-nature-guide"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="canyon-nature-guide"],
  [data-bot="canyon-nature-guide"] *,
  [data-bot="canyon-nature-guide"] *::before,
  [data-bot="canyon-nature-guide"] *::after {
    animation: none !important;
    transition: none !important;
  }
}
`;

function chipClass(active: boolean): string {
  return active
    ? 'min-h-[44px] rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]'
    : 'min-h-[44px] rounded-full border border-[var(--uml-line)] bg-transparent px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]';
}

const CATEGORY_FILTERS = ['all', ...NATURE_CATEGORIES] as const;
type CategoryFilter = (typeof CATEGORY_FILTERS)[number];

function categoryName(category: CategoryFilter): string {
  return category === 'all' ? 'All' : CATEGORY_LABEL[category];
}

/**
 * Four-season Wasatch field guide.
 * House and month set the opening chapter. Guests can switch season, category, and house.
 * Checked sightings persist per house. The copy block is the family field sheet.
 */
export function CanyonNatureGuide({
  house: houseProp,
  month,
}: {
  house?: HouseId | 'together';
  month?: number;
}) {
  const [house, setHouse] = React.useState<NatureHouse>(isNatureHouse(houseProp) ? houseProp : 'together');
  const [season, setSeason] = React.useState<NatureSeason>(() => natureSeasonForMonth(month, new Date()));
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [log, setLog] = React.useState<NatureLog>(() => emptyNatureLog(isNatureHouse(houseProp) ? houseProp : 'together'));
  const [notice, setNotice] = React.useState<string | null>(null);
  const notesRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    setHouse(isNatureHouse(houseProp) ? houseProp : 'together');
  }, [houseProp]);

  React.useEffect(() => {
    setSeason(natureSeasonForMonth(month, new Date()));
  }, [month]);

  React.useEffect(() => {
    try {
      setLog(loadNatureLog(window.localStorage, house));
    } catch {
      setLog(emptyNatureLog(house));
    }
    setNotice(null);
  }, [house]);

  const notes: FieldNotes = React.useMemo(
    () => buildFieldNotes({ house, season, category, checkedIds: log.checkedIds }),
    [house, season, category, log.checkedIds],
  );
  const visible = React.useMemo(
    () => filterSightings({ house, season, category: category === 'all' ? 'all' : category }),
    [house, season, category],
  );

  function toggle(id: string) {
    setNotice(null);
    setLog((current) => {
      const next = toggleNatureSighting(current, id);
      saveNatureLog(window.localStorage, next);
      return next;
    });
  }

  function resetLog() {
    setLog(resetNatureLog(window.localStorage, house));
    setNotice('Spotting log cleared for this house.');
  }

  async function copyNotes() {
    const text = notes.text;
    const node = notesRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setNotice('Field notes copied.');
    } catch {
      if (node) {
        node.focus();
        node.select();
      }
      setNotice('Clipboard unavailable. The field notes are selected in the box.');
    }
  }

  return (
    <section
      id="canyon-nature-guide"
      data-bot="canyon-nature-guide"
      data-themes="alpine-pine fresh-snow"
      data-house={house}
      data-season={season}
      data-month={month ?? ''}
      data-category={category}
      data-count={visible.length}
      data-checked={notes.checkedIds.length}
      className="overflow-hidden rounded-[28px] text-[var(--uml-ink)] motion-reduce:transition-none"
      aria-labelledby="canyon-nature-title"
    >
      <style>{GUIDE_CSS}</style>
      <div className="border-b border-[var(--uml-line)] px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">
          <Binoculars className="h-3.5 w-3.5" aria-hidden />
          Utah four-season field guide
        </div>
        <h2 id="canyon-nature-title" className="font-display mt-2 text-4xl leading-tight text-[var(--uml-ink)] sm:text-5xl">
          Wildlife, wildflowers, foliage, and birding
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
          A Wasatch naturalist card for aspen and bigtooth maple, summer bloom, snowmelt, and winter wildlife.
          Check what the family actually sees, then copy one plain-text sheet. Nothing here promises a sighting.
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="canyon-nature-place">
          {notes.chapter.place}
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="canyon-nature-honesty">
          {notes.chapter.honesty}
        </p>
      </div>

      <div className="px-5 py-6 sm:px-8">
        <div className="flex flex-wrap gap-2" role="group" aria-label="House">
          {NATURE_HOUSES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={house === id}
              data-bot="canyon-nature-house"
              data-house={id}
              className={chipClass(house === id)}
              onClick={() => setHouse(id)}
            >
              {NATURE_HOUSE_LABEL[id]}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Season">
          {NATURE_SEASONS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={season === id}
              data-bot="canyon-nature-season"
              data-season={id}
              className={chipClass(season === id)}
              onClick={() => setSeason(id)}
            >
              {SEASON_LABEL[id]}
            </button>
          ))}
        </div>

        <article className="canyon-nature-well mt-5 rounded-2xl px-4 py-4" data-bot="canyon-nature-chapter">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">{notes.seasonLabel}</p>
          <h3 className="font-display mt-1 text-3xl text-[var(--uml-ink)]">{notes.chapter.title}</h3>
          <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]">{notes.chapter.window}</p>
          {notes.chapter.paragraphs.map((paragraph) => (
            <p key={paragraph.slice(0, 48)} className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">
              {paragraph}
            </p>
          ))}
          <ul className="mt-4 flex flex-wrap gap-2" data-bot="canyon-nature-places">
            {notes.chapter.places.map((place) => (
              <li
                key={place}
                className="rounded-full border border-[var(--uml-line)] px-3 py-1 text-[11px] uppercase tracking-[0.12em] text-[var(--uml-muted)]"
              >
                {place}
              </li>
            ))}
          </ul>
        </article>

        <section className="mt-5" data-bot="canyon-nature-stewardship" aria-label="Wildlife ethics and road safety">
          <h3 className="font-display text-2xl text-[var(--uml-ink)]">Stewardship and the road</h3>
          <ul className="mt-3 grid gap-2 text-sm leading-relaxed text-[var(--uml-muted)]">
            {notes.stewardship.map((line) => (
              <li key={line} className="canyon-nature-well rounded-2xl px-4 py-3">
                {line}
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Category">
          {CATEGORY_FILTERS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={category === id}
              data-bot="canyon-nature-category"
              data-category={id}
              className={chipClass(category === id)}
              onClick={() => setCategory(id)}
            >
              {categoryName(id)}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-3" data-bot="canyon-nature-list">
          {visible.map((row) => {
            const checked = log.checkedIds.includes(row.id);
            const where = row.where[house] ?? '';
            return (
              <label
                key={row.id}
                className="canyon-nature-well flex cursor-pointer gap-3 rounded-2xl px-4 py-3 text-sm leading-relaxed"
                data-bot="canyon-nature-spot"
                data-sighting={row.id}
                data-checked={checked ? 'yes' : 'no'}
              >
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 shrink-0 accent-[var(--uml-gold)]"
                  checked={checked}
                  onChange={() => toggle(row.id)}
                />
                <span>
                  <span className="font-semibold text-[var(--uml-ink)]">{row.commonName}</span>
                  <span className="ml-2 text-[11px] uppercase tracking-[0.14em] text-[var(--uml-gold)]">
                    {CATEGORY_LABEL[row.category]}
                  </span>
                  <span className="mt-1 block text-[var(--uml-muted)]">{where}</span>
                  <span className="mt-1 block text-[var(--uml-muted)]">{row.ethic}</span>
                </span>
              </label>
            );
          })}
        </div>
        {visible.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--uml-muted)]" data-bot="canyon-nature-empty">
            Nothing in this filter is on the spotting list.
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" data-bot="canyon-nature-copy" className={chipClass(true)} onClick={() => void copyNotes()}>
            <Copy className="mr-2 inline h-3.5 w-3.5" aria-hidden />
            Copy field notes
          </button>
          <button type="button" data-bot="canyon-nature-reset" className={chipClass(false)} onClick={resetLog}>
            <RotateCcw className="mr-2 inline h-3.5 w-3.5" aria-hidden />
            Reset log
          </button>
          <p className="text-xs text-[var(--uml-muted)]" data-bot="canyon-nature-progress">
            Checked {notes.checkedIds.length} of {visible.length} in this view.
          </p>
        </div>
        {notice ? (
          <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="canyon-nature-notice" aria-live="polite">
            {notice}
          </p>
        ) : null}

        <label className="mt-4 block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor="canyon-nature-notes">
          Family Nature Field Walk Notes
        </label>
        <textarea
          id="canyon-nature-notes"
          ref={notesRef}
          readOnly
          rows={14}
          value={notes.text}
          data-bot="canyon-nature-notes"
          className="mt-2 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-4 py-3 text-sm leading-relaxed text-[var(--uml-ink)]"
          aria-label="Family Nature Field Walk Notes"
        />
      </div>
    </section>
  );
}
